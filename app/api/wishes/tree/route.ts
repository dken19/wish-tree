import { NextResponse } from 'next/server'
import { Timestamp } from 'firebase-admin/firestore'
import { getAdminDb, isAdminConfigured } from '@/lib/firebase.admin'
import { SEED_WISHES } from '@/lib/wishes'
import { publicWish, type PublicWish } from '@/lib/wishServer'

export const runtime = 'nodejs'

// GET /api/wishes/tree?before=<createdAt ms>: điều ước ĐÃ DUYỆT treo trên cây, mới nhất trước,
// PHÂN TRANG theo con trỏ createdAt (mỗi trang TREE_PAGE doc -> mỗi lượt đọc Firestore nhỏ).
// Thay cho onSnapshot realtime: client không cần Firestore SDK; mọi người dùng chung kết quả
// qua CDN 60s (URL trang sau suy ra từ trang trước nên cũng trùng nhau giữa người xem) + memo
// instance 60s -> lượt đọc Firestore tính theo lần HẾT CACHE, không theo số người xem.
// Ước vừa gửi do client tự thêm (Composer -> useScene.addWish). Index status + createdAt đã có.
export const TREE_PAGE = 50
const TTL = 60_000
const memo = new Map<string, { at: number; body: Body }>()
type Body = { items: PublicWish[] | typeof SEED_WISHES; next: number | null }

const HEADERS = { 'Cache-Control': 's-maxage=60, stale-while-revalidate=300' }

export async function GET(req: Request) {
  if (!isAdminConfigured) {
    return NextResponse.json({ items: SEED_WISHES, next: null }, { headers: HEADERS })
  }
  const raw = new URL(req.url).searchParams.get('before')
  const before = raw && /^\d{1,15}$/.test(raw) ? Number(raw) : null
  const key = String(before ?? '')
  const hit = memo.get(key)
  if (hit && Date.now() - hit.at < TTL) return NextResponse.json(hit.body, { headers: HEADERS })

  try {
    let q = getAdminDb()!
      .collection('wishes')
      .where('status', '==', 'approved')
      .orderBy('createdAt', 'desc')
    if (before !== null) q = q.startAfter(Timestamp.fromMillis(before))
    const snap = await q.limit(TREE_PAGE).get()
    const items = snap.docs.map(publicWish)
    const last = items[items.length - 1]
    const body: Body = { items, next: items.length === TREE_PAGE && last?.createdAt ? last.createdAt : null }
    if (memo.size > 50) memo.clear()
    memo.set(key, { at: Date.now(), body })
    return NextResponse.json(body, { headers: HEADERS })
  } catch (e) {
    console.error('[wishes/tree] query failed', e)
    if (hit) return NextResponse.json(hit.body, { headers: HEADERS })
    return NextResponse.json({ error: 'Không tải được điều ước' }, { status: 500 })
  }
}
