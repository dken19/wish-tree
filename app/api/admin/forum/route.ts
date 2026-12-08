import { NextResponse } from 'next/server'
import { postDelta, writeStats } from '@/lib/siteStatsServer'
import { FieldValue } from 'firebase-admin/firestore'
import { getAdminDb, isAdminConfigured } from '@/lib/firebase.admin'
import { checkAdmin } from '@/lib/adminAuth'
import { millis } from '@/lib/wishServer'
import { excerpt } from '@/lib/forum'
import { postsCol, revalidatePost, syncWishStory } from '@/lib/forumServer'

export const runtime = 'nodejs'

function deny(status: number, error: string) {
  return NextResponse.json({ error }, { status })
}

// GET ?view=reported|recent — quản trị Gốc Cây Tâm Sự.
//  reported: báo cáo CHƯA xử lý gộp theo nội dung (orderBy createdAt rồi lọc bộ nhớ, khỏi composite index)
//  recent: 60 bài mới nhất ở MỌI trạng thái (kèm tên thật + trạng thái)
export async function GET(req: Request) {
  const auth = await checkAdmin(req)
  if (!auth.ok) return deny(auth.status, auth.error)
  if (!isAdminConfigured) return deny(503, 'Máy chủ chưa cấu hình Firebase Admin')
  const db = getAdminDb()!
  const view = new URL(req.url).searchParams.get('view') === 'recent' ? 'recent' : 'reported'

  if (view === 'recent') {
    const snap = await postsCol(db).orderBy('createdAt', 'desc').limit(60).get()
    return NextResponse.json({
      items: snap.docs.map((d) => ({
        key: d.id,
        postId: d.id,
        replyId: null,
        no: d.get('no') ?? null,
        title: String(d.get('title') ?? ''),
        text: excerpt(String(d.get('body') ?? ''), 400),
        author: String(d.get('author') ?? ''),
        anon: Boolean(d.get('anon')),
        status: String(d.get('status') ?? ''),
        pinned: Boolean(d.get('pinned')),
        count: Number(d.get('reportCount') ?? 0),
        reasons: {},
        lastAt: millis(d.get('createdAt')),
      })),
    })
  }

  const snap = await db.collection('forumReports').orderBy('createdAt', 'desc').limit(300).get()
  type G = { key: string; postId: string; replyId: string | null; count: number; reasons: Record<string, number>; lastAt: number }
  const groups = new Map<string, G>()
  for (const d of snap.docs) {
    if (d.get('resolved')) continue
    const postId = String(d.get('postId'))
    const replyId = d.get('replyId') ? String(d.get('replyId')) : null
    const key = `${postId}__${replyId ?? 'post'}`
    const g = groups.get(key) ?? { key, postId, replyId, count: 0, reasons: {}, lastAt: 0 }
    g.count++
    const r = String(d.get('reason'))
    g.reasons[r] = (g.reasons[r] ?? 0) + 1
    g.lastAt = Math.max(g.lastAt, millis(d.get('createdAt')))
    groups.set(key, g)
  }
  const list = [...groups.values()].sort((a, b) => b.count - a.count || b.lastAt - a.lastAt).slice(0, 60)
  const items = await Promise.all(
    list.map(async (g) => {
      const pRef = postsCol(db).doc(g.postId)
      const [p, r] = await Promise.all([pRef.get(), g.replyId ? pRef.collection('replies').doc(g.replyId).get() : null])
      const t = r ?? p
      return {
        ...g,
        no: p.get('no') ?? null,
        title: String(p.get('title') ?? ''),
        text: t.exists ? excerpt(String((r ? t.get('text') : t.get('body')) ?? ''), 400) : '(đã xoá)',
        author: String(t.get('author') ?? ''),
        anon: Boolean(t.get('anon')),
        status: r ? (r.get('hidden') ? 'hidden' : 'live') : String(p.get('status') ?? ''),
      }
    })
  )
  return NextResponse.json({ items })
}

// PATCH { postId, replyId?, action: 'hide'|'show'|'dismiss'|'pin'|'unpin' } — ẩn / hiện lại; đánh dấu báo cáo đã xử lý;
// ghim / bỏ ghim bài lên đầu danh sách.
export async function PATCH(req: Request) {
  const auth = await checkAdmin(req)
  if (!auth.ok) return deny(auth.status, auth.error)
  if (!isAdminConfigured) return deny(503, 'Máy chủ chưa cấu hình Firebase Admin')
  const b = (await req.json().catch(() => ({}))) as { postId?: unknown; replyId?: unknown; action?: unknown }
  const postId = typeof b.postId === 'string' ? b.postId : ''
  const replyId = typeof b.replyId === 'string' && b.replyId ? b.replyId : null
  const action = b.action
  if (!/^[\w-]{1,64}$/.test(postId) || (replyId && !/^[\w-]{1,64}$/.test(replyId))) return deny(400, 'bad request')
  if (action !== 'hide' && action !== 'show' && action !== 'dismiss' && action !== 'pin' && action !== 'unpin')
    return deny(400, 'bad action')

  const db = getAdminDb()!
  const pRef = postsCol(db).doc(postId)
  const p = await pRef.get()
  if (!p.exists) return deny(404, 'Không tìm thấy bài')
  if (action === 'pin' || action === 'unpin') {
    if (replyId) return deny(400, 'Chỉ ghim được bài')
    await pRef.update({ pinned: action === 'pin' })
    revalidatePost(p.get('no'))
    return NextResponse.json({ ok: true })
  }
  const hide = action === 'hide'

  if (replyId) {
    const rRef = pRef.collection('replies').doc(replyId)
    await db.runTransaction(async (t) => {
      const r = await t.get(rRef)
      if (!r.exists) return
      const was = Boolean(r.get('hidden'))
      if (was !== hide) {
        t.update(rRef, { hidden: hide })
        t.update(pRef, { replyCount: FieldValue.increment(hide ? -1 : 1) })
      }
    })
  } else {
    await db.runTransaction(async (t) => {
      const cur = await t.get(pRef)
      if (!cur.exists || cur.get('status') === 'deleted') return
      writeStats(t, db, postDelta(cur.get('status'), hide ? 'hidden' : 'live'))
      t.update(pRef, hide ? { status: 'hidden' } : { status: 'live', flagged: false })
    })
  }

  const reps = await db.collection('forumReports').where('postId', '==', postId).limit(200).get()
  const batch = db.batch()
  reps.docs
    .filter((d) => (d.get('replyId') ?? null) === replyId && !d.get('resolved'))
    .forEach((d) => batch.update(d.ref, { resolved: true, resolvedBy: auth.email ?? 'secret' }))
  await batch.commit()
  if (!replyId) await syncWishStory(db, p.get('wishId'))
  revalidatePost(p.get('no'), p.get('wishNo'))
  return NextResponse.json({ ok: true })
}
