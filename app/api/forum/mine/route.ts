import { NextResponse } from 'next/server'
import { getAdminDb, isAdminConfigured } from '@/lib/firebase.admin'
import { viewerFromRequest } from '@/lib/wishServer'
import { postsCol, publicPost, summarize } from '@/lib/forumServer'

export const runtime = 'nodejs'

// GET: bài CỦA CHÍNH người đăng nhập (đang hiện hoặc bị ẩn chờ xử lý; bỏ bài đã tự gỡ).
// Client so replyCount với số đã xem (localStorage) -> nhãn "N phản hồi mới" + chấm đỏ ở menu.
export async function GET(req: Request) {
  if (!isAdminConfigured) return NextResponse.json({ items: [] })
  const viewer = await viewerFromRequest(req)
  if (!viewer) return NextResponse.json({ error: 'Đăng nhập nhé' }, { status: 401 })
  const snap = await postsCol(getAdminDb()!).where('uid', '==', viewer.uid).limit(200).get()
  const items = snap.docs
    .filter((d) => d.get('status') !== 'deleted')
    .map((d) => ({ ...summarize(publicPost(d)), hidden: d.get('status') !== 'live' }))
    .sort((a, b) => b.lastActivityAt - a.lastActivityAt)
  return NextResponse.json({ items }, { headers: { 'Cache-Control': 'private, no-store' } })
}
