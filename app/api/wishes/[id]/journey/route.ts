import { NextResponse } from 'next/server'
import { revalidatePath } from 'next/cache'
import { FieldValue } from 'firebase-admin/firestore'
import { getAdminDb, isAdminConfigured } from '@/lib/firebase.admin'
import { rateLimit } from '@/lib/ratelimit'
import { containsProfanity } from '@/lib/profanity'
import { isLiveStatus } from '@/lib/wishMeta'
import { viewerFromRequest } from '@/lib/wishServer'
import { revalidateWishPage } from '@/lib/wishDetail'
import { notify } from '@/lib/notify'
import { notifyFollowers, wishHref } from '@/lib/journeyServer'
import { readSteps, validateStepTexts, type JourneyStep } from '@/lib/journey'

export const runtime = 'nodejs'

// HÀNH TRÌNH ĐIỀU ƯỚC (lib/journey).
// GET   -> { steps, followCount, following } (số mới nhất; trang chi tiết là ISR nên có thể cũ ≤5 phút)
// POST  { action: 'follow' | 'unfollow' } -> người đăng nhập đồng hành / thôi đồng hành (không phải chủ ước)
// PATCH { steps?: string[], toggle?: { i, done } } -> CHỈ CHỦ ƯỚC: sửa danh sách chặng / đánh dấu 1 chặng xong

function deny(status: number, error: string) {
  return NextResponse.json({ error }, { status })
}
const cleanId = (s: string) => !!s && !s.includes('/') && s.length < 64

export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params
  if (!isAdminConfigured || !cleanId(id)) return NextResponse.json({ steps: [], followCount: 0, following: false })
  const db = getAdminDb()!
  const ref = db.collection('wishes').doc(id)
  const viewer = await viewerFromRequest(req)
  const [w, f] = await Promise.all([ref.get(), viewer ? ref.collection('follows').doc(viewer.uid).get() : null])
  if (!w.exists || !isLiveStatus(w.get('status')) || w.get('flagged')) return deny(404, 'Không tìm thấy điều ước')
  return NextResponse.json({
    steps: readSteps(w.get('steps')),
    followCount: Math.max(0, Number(w.get('followCount') ?? 0)),
    following: f?.get('on') === true,
  })
}

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params
  if (!isAdminConfigured) return deny(503, 'Máy chủ chưa cấu hình lưu trữ (Firebase Admin)')
  if (!cleanId(id)) return deny(400, 'Thiếu điều ước')
  const viewer = await viewerFromRequest(req, true)
  if (!viewer) return deny(401, 'Đăng nhập để đồng hành cùng điều ước nhé')
  const body = (await req.json().catch(() => ({}))) as { action?: unknown }
  if (body.action !== 'follow' && body.action !== 'unfollow') return deny(400, 'bad request')
  const on = body.action === 'follow'
  if (!rateLimit(`follow:${viewer.uid}`, 40, 60_000).ok) return deny(429, 'Bạn bấm hơi nhanh, chậm lại chút nhé.')

  const db = getAdminDb()!
  const ref = db.collection('wishes').doc(id)
  const mineRef = ref.collection('follows').doc(viewer.uid)
  const res = await db.runTransaction(async (t) => {
    const [w, m] = await Promise.all([t.get(ref), t.get(mineRef)])
    if (!w.exists || !isLiveStatus(w.get('status')) || w.get('flagged')) return null
    if (w.get('uid') === viewer.uid) return 'own' as const
    const was = m.get('on') === true
    const count = Math.max(0, Number(w.get('followCount') ?? 0))
    if (was === on) return { w, first: false, count }
    t.set(mineRef, { on, updatedAt: FieldValue.serverTimestamp(), ...(m.exists ? {} : { createdAt: FieldValue.serverTimestamp() }) }, { merge: true })
    t.update(ref, { followCount: FieldValue.increment(on ? 1 : -1) })
    return { w, first: on && !m.exists, count: Math.max(0, count + (on ? 1 : -1)) }
  })
  if (!res) return deny(404, 'Điều ước không còn trên cây')
  if (res === 'own') return deny(400, 'Đây là điều ước của bạn mà')
  // báo chủ ước: chỉ lần ĐẦU người này đồng hành (bỏ rồi bấm lại không báo nữa)
  const owner = res.w.get('uid')
  if (res.first && typeof owner === 'string' && owner)
    await notify(db, [
      {
        uid: owner,
        type: 'wish-follow',
        actor: viewer.name,
        href: wishHref(res.w),
        title: String(res.w.get('text') ?? ''),
        key: `follow__${id}__${viewer.uid}`,
      },
    ])
  return NextResponse.json({ following: on, followCount: res.count })
}

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params
  if (!isAdminConfigured) return deny(503, 'Máy chủ chưa cấu hình lưu trữ (Firebase Admin)')
  if (!cleanId(id)) return deny(400, 'Thiếu điều ước')
  const viewer = await viewerFromRequest(req, true)
  if (!viewer) return deny(401, 'Đăng nhập để sửa hành trình nhé')
  const body = (await req.json().catch(() => ({}))) as { steps?: unknown; toggle?: unknown }
  if (!rateLimit(`journey:${viewer.uid}`, 30, 60_000).ok) return deny(429, 'Bạn sửa hơi nhanh, nghỉ chút rồi thử lại nhé.')

  const db = getAdminDb()!
  const ref = db.collection('wishes').doc(id)
  const doc = await ref.get()
  // không lộ ước người khác: không phải của mình -> 404
  if (!doc.exists || doc.get('uid') !== viewer.uid) return deny(404, 'Không tìm thấy điều ước')
  if (!isLiveStatus(doc.get('status')) || doc.get('flagged'))
    return deny(409, 'Điều ước đang chờ duyệt hoặc tạm ẩn nên chưa sửa hành trình được')

  const cur = readSteps(doc.get('steps'))
  let next: JourneyStep[]
  let newlyDone: JourneyStep | null = null

  if (body.steps !== undefined) {
    const v = validateStepTexts(body.steps)
    if (!v.ok) return deny(400, v.reason)
    if (v.texts.some((t) => containsProfanity(t))) return deny(400, 'Có từ ngữ chưa phù hợp, sửa lại giúp mình nhé')
    // giữ trạng thái "xong" của chặng cũ trùng chữ (sửa thứ tự / thêm bớt không làm mất dấu tích)
    const pool = [...cur]
    next = v.texts.map((t) => {
      const k = pool.findIndex((s) => s.t === t)
      if (k < 0) return { t, done: false, at: 0 }
      return pool.splice(k, 1)[0]
    })
  } else if (body.toggle && typeof body.toggle === 'object') {
    const { i, done } = body.toggle as { i?: unknown; done?: unknown }
    if (typeof i !== 'number' || !Number.isInteger(i) || i < 0 || i >= cur.length || typeof done !== 'boolean')
      return deny(400, 'Chặng không hợp lệ')
    next = cur.map((s, k) => (k === i ? { ...s, done, at: done ? s.at || Date.now() : 0 } : s))
    if (done && !cur[i].done) newlyDone = next[i]
  } else {
    return deny(400, 'Không có gì để cập nhật')
  }

  await ref.update({ steps: next })
  revalidateWishPage(doc.get('no'), doc.get('shareKey'))
  try {
    revalidatePath('/uoc-thanh')
  } catch {}

  if (newlyDone) {
    const i = next.indexOf(newlyDone)
    await notifyFollowers(db, doc, 'wish-step', `Chặng ${i + 1}/${next.length}: ${newlyDone.t}`, `step__${id}__${i}`)
  }
  return NextResponse.json({ steps: next })
}
