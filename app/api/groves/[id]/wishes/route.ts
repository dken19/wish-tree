import { NextResponse } from 'next/server'
import { FieldValue } from 'firebase-admin/firestore'
import { getAdminDb, isAdminConfigured } from '@/lib/firebase.admin'
import { rateLimit } from '@/lib/ratelimit'
import { validateWish } from '@/lib/profanity'
import { isThemeKey } from '@/lib/themes'
import { viewerFromRequest } from '@/lib/wishServer'
import { notify } from '@/lib/notify'
import { cleanId, grovePath } from '@/lib/grove'
import { groveRef, isMember, memberUids } from '@/lib/groveServer'

export const runtime = 'nodejs'

// Điều ước TRONG một cây (chỉ thành viên). Tách hẳn khỏi collection `wishes` công khai -> không bao giờ lọt ra
// cây lớn, /dieu-uoc, tìm kiếm, sitemap, llms. Không qua hàng chờ duyệt (nhóm kín, người viết đã đăng nhập).
// POST   { text, theme }        -> treo ước (báo các thành viên khác, 1 thông báo gộp / cây / người)
// PATCH  { wid, action:'heart' } -> bật/tắt tim
// DELETE ?wid=                  -> người viết hoặc chủ cây gỡ

function deny(status: number, error: string) {
  return NextResponse.json({ error }, { status })
}

async function load(req: Request, id: string) {
  if (!isAdminConfigured) return { err: deny(503, 'Máy chủ chưa cấu hình lưu trữ (Firebase Admin)') }
  if (!cleanId(id)) return { err: deny(404, 'Không tìm thấy cây') }
  const viewer = await viewerFromRequest(req, true)
  if (!viewer) return { err: deny(401, 'Đăng nhập để tiếp tục nhé') }
  const db = getAdminDb()!
  const g = await groveRef(db, id).get()
  if (!isMember(g, viewer.uid)) return { err: deny(404, 'Không tìm thấy cây, hoặc bạn không còn là thành viên') }
  return { viewer, db, g }
}

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params
  const r = await load(req, id)
  if (r.err) return r.err
  const { viewer, db, g } = r
  const body = (await req.json().catch(() => ({}))) as { text?: unknown; theme?: unknown }
  const text = typeof body.text === 'string' ? body.text.trim() : ''
  const theme = typeof body.theme === 'string' ? body.theme : ''
  if (!isThemeKey(theme)) return deny(400, 'Chủ đề không hợp lệ')
  const v = validateWish(text)
  if (!v.ok) return deny(400, v.reason)
  if (!rateLimit(`grove-wish:${viewer.uid}`, 12, 60 * 60_000).ok) return deny(429, 'Bạn treo nhiều quá, nghỉ chút rồi treo tiếp nhé.')

  const ref = g.ref.collection('wishes').doc()
  const batch = db.batch()
  batch.set(ref, {
    text,
    theme,
    uid: viewer.uid,
    author: viewer.name,
    photo: viewer.photo,
    hearts: 0,
    createdAt: FieldValue.serverTimestamp(),
  })
  batch.update(g.ref, { wishCount: FieldValue.increment(1), lastWishAt: FieldValue.serverTimestamp() })
  await batch.commit()

  const others = memberUids(g).filter((u) => u !== viewer.uid)
  for (let i = 0; i < others.length; i += 50)
    await notify(
      db,
      others.slice(i, i + 50).map((uid) => ({
        uid,
        type: 'grove-wish' as const,
        actor: viewer.name,
        href: grovePath(id),
        title: String(g.get('name') ?? ''),
        text,
        // gộp: mỗi người 1 thông báo / cây (ước mới đè lên, đánh dấu chưa đọc lại)
        key: `gwish__${id}__${uid}`,
      }))
    )
  return NextResponse.json({
    wish: { id: ref.id, text, theme, author: viewer.name, photo: viewer.photo, hearts: 0, hearted: false, mine: true, createdAt: Date.now() },
  })
}

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params
  const r = await load(req, id)
  if (r.err) return r.err
  const { viewer, db, g } = r
  const body = (await req.json().catch(() => ({}))) as { wid?: unknown; action?: unknown }
  if (!cleanId(body.wid) || body.action !== 'heart') return deny(400, 'bad request')
  if (!rateLimit(`grove-heart:${viewer.uid}`, 60, 60_000).ok) return deny(429, 'Bạn bấm hơi nhanh, chậm lại chút nhé.')
  const wref = g.ref.collection('wishes').doc(body.wid)
  const href = wref.collection('hearts').doc(viewer.uid)
  const res = await db.runTransaction(async (t) => {
    const [w, h] = await Promise.all([t.get(wref), t.get(href)])
    if (!w.exists) return null
    const on = !h.exists
    if (on) t.set(href, { at: FieldValue.serverTimestamp() })
    else t.delete(href)
    t.update(wref, { hearts: FieldValue.increment(on ? 1 : -1) })
    return { hearted: on, hearts: Math.max(0, Number(w.get('hearts') ?? 0) + (on ? 1 : -1)) }
  })
  return res ? NextResponse.json(res) : deny(404, 'Điều ước không còn nữa')
}

export async function DELETE(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params
  const r = await load(req, id)
  if (r.err) return r.err
  const { viewer, db, g } = r
  const wid = new URL(req.url).searchParams.get('wid')
  if (!cleanId(wid)) return deny(400, 'Thiếu điều ước')
  const wref = g.ref.collection('wishes').doc(wid)
  const ok = await db.runTransaction(async (t) => {
    const w = await t.get(wref)
    if (!w.exists) return false
    if (w.get('uid') !== viewer.uid && g.get('ownerUid') !== viewer.uid) return 'forbidden' as const
    t.delete(wref)
    t.update(g.ref, { wishCount: FieldValue.increment(-1) })
    return true
  })
  if (ok === 'forbidden') return deny(403, 'Chỉ người viết hoặc chủ cây mới gỡ được')
  return ok ? NextResponse.json({ ok: true }) : deny(404, 'Điều ước không còn nữa')
}
