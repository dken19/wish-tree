import { NextResponse } from 'next/server'
import { getAdminDb, isAdminConfigured } from '@/lib/firebase.admin'
import { millis, viewerFromRequest } from '@/lib/wishServer'

export const runtime = 'nodejs'

const LIMIT = 60

// GET: thông báo CỦA người đăng nhập, mới -> cũ (where uid == rồi sort bộ nhớ -> khỏi composite index;
// đọc tối đa 60 doc). Trả { items (30 mới nhất), unread }.
export async function GET(req: Request) {
  if (!isAdminConfigured) return NextResponse.json({ items: [], unread: 0 })
  const viewer = await viewerFromRequest(req)
  if (!viewer) return NextResponse.json({ error: 'Đăng nhập nhé' }, { status: 401 })
  const snap = await getAdminDb()!.collection('notifications').where('uid', '==', viewer.uid).limit(LIMIT).get()
  const all = snap.docs
    .map((d) => ({
      id: d.id,
      type: String(d.get('type') ?? ''),
      actor: d.get('actor') ? String(d.get('actor')) : null,
      href: String(d.get('href') ?? '/'),
      title: String(d.get('title') ?? ''),
      text: String(d.get('text') ?? ''),
      read: Boolean(d.get('read')),
      createdAt: millis(d.get('createdAt')),
    }))
    .sort((a, b) => b.createdAt - a.createdAt)
  return NextResponse.json(
    { items: all.slice(0, 30), unread: all.filter((x) => !x.read).length },
    { headers: { 'Cache-Control': 'private, no-store' } }
  )
}

// PATCH { id? }: đánh dấu đã đọc 1 thông báo (id) hoặc TẤT CẢ (không id). Chỉ của chính mình.
export async function PATCH(req: Request) {
  if (!isAdminConfigured) return NextResponse.json({ ok: true })
  const viewer = await viewerFromRequest(req)
  if (!viewer) return NextResponse.json({ error: 'Đăng nhập nhé' }, { status: 401 })
  const b = (await req.json().catch(() => ({}))) as { id?: unknown }
  const db = getAdminDb()!
  if (typeof b.id === 'string' && /^[\w-]{1,200}$/.test(b.id)) {
    const ref = db.collection('notifications').doc(b.id)
    const d = await ref.get()
    if (d.exists && d.get('uid') === viewer.uid && !d.get('read')) await ref.update({ read: true })
    return NextResponse.json({ ok: true })
  }
  const snap = await db.collection('notifications').where('uid', '==', viewer.uid).limit(LIMIT).get()
  const batch = db.batch()
  let n = 0
  for (const d of snap.docs)
    if (!d.get('read')) {
      batch.update(d.ref, { read: true })
      n++
    }
  if (n) await batch.commit()
  return NextResponse.json({ ok: true })
}
