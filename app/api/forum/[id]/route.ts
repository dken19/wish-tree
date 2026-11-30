import { NextResponse } from 'next/server'
import { getAdminDb, isAdminConfigured } from '@/lib/firebase.admin'
import { viewerFromRequest } from '@/lib/wishServer'
import { postsCol, revalidatePost } from '@/lib/forumServer'

export const runtime = 'nodejs'

function deny(status: number, error: string) {
  return NextResponse.json({ error }, { status })
}

// DELETE: người viết tự gỡ bài của mình (status 'deleted', giữ doc để admin tra cứu).
export async function DELETE(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params
  if (!isAdminConfigured) return deny(503, 'Máy chủ chưa cấu hình lưu trữ')
  if (!/^[\w-]{1,64}$/.test(id)) return deny(400, 'bad request')
  const viewer = await viewerFromRequest(req, true)
  if (!viewer) return deny(401, 'Đăng nhập lại nhé')
  const ref = postsCol(getAdminDb()!).doc(id)
  const d = await ref.get()
  if (!d.exists || d.get('uid') !== viewer.uid || d.get('status') === 'deleted')
    return deny(404, 'Không tìm thấy bài')
  await ref.update({ status: 'deleted' })
  revalidatePost(d.get('no'))
  return NextResponse.json({ ok: true })
}
