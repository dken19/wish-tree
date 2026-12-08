import { NextResponse } from 'next/server'
import { postDelta, writeStats } from '@/lib/siteStatsServer'
import { getAdminDb, isAdminConfigured } from '@/lib/firebase.admin'
import { viewerFromRequest } from '@/lib/wishServer'
import { postsCol, revalidatePost, syncWishStory } from '@/lib/forumServer'
import { deleteStorageFile } from '@/lib/imageServer'

export const runtime = 'nodejs'

function deny(status: number, error: string) {
  return NextResponse.json({ error }, { status })
}

// DELETE: người viết tự gỡ bài của mình (status 'deleted', giữ doc để admin tra cứu; xoá ảnh trên Storage).
export async function DELETE(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params
  if (!isAdminConfigured) return deny(503, 'Máy chủ chưa cấu hình lưu trữ')
  if (!/^[\w-]{1,64}$/.test(id)) return deny(400, 'bad request')
  const viewer = await viewerFromRequest(req, true)
  if (!viewer) return deny(401, 'Đăng nhập lại nhé')
  const db = getAdminDb()!
  const ref = postsCol(db).doc(id)
  // transaction: đổi trạng thái + trừ số bài toàn trang (nếu bài đang hiện) cùng lúc
  const d = await db.runTransaction(async (t) => {
    const cur = await t.get(ref)
    if (!cur.exists || cur.get('uid') !== viewer.uid || cur.get('status') === 'deleted') return null
    writeStats(t, db, postDelta(cur.get('status'), 'deleted'))
    t.update(ref, { status: 'deleted' })
    return cur
  })
  if (!d) return deny(404, 'Không tìm thấy bài')
  // người viết gỡ bài -> xoá luôn ảnh (admin ẩn bài thì GIỮ ảnh để còn hiện lại)
  const imgs = d.get('images')
  if (Array.isArray(imgs)) await Promise.all(imgs.map((x) => (typeof x?.path === 'string' ? deleteStorageFile(x.path) : null)))
  await syncWishStory(db, d.get('wishId'))
  revalidatePost(d.get('no'), d.get('wishNo'))
  return NextResponse.json({ ok: true })
}
