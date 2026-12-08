import { NextResponse } from 'next/server'
import { postDelta, writeStats } from '@/lib/siteStatsServer'
import { FieldValue } from 'firebase-admin/firestore'
import { getAdminDb, isAdminConfigured } from '@/lib/firebase.admin'
import { rateLimit } from '@/lib/ratelimit'
import { AUTO_HIDE_REPORTS, isReportReason } from '@/lib/wishMeta'
import { viewerFromRequest } from '@/lib/wishServer'
import { postsCol, revalidatePost, syncWishStory } from '@/lib/forumServer'

export const runtime = 'nodejs'

function deny(status: number, error: string) {
  return NextResponse.json({ error }, { status })
}

// POST { postId, replyId?, reason }: báo cáo bài / phản hồi ở Gốc Cây Tâm Sự — CHỈ người đăng nhập.
// Doc `forumReports/{uid}__{postId}__{replyId|post}` (1 lần/tài khoản/nội dung). Đủ AUTO_HIDE_REPORTS
// -> bài `status:'hidden'` + flagged / phản hồi `hidden` (giảm replyCount); admin xử lý ở tab "Tâm sự".
export async function POST(req: Request) {
  if (!isAdminConfigured) return deny(503, 'Máy chủ chưa cấu hình lưu trữ')
  const viewer = await viewerFromRequest(req, true)
  if (!viewer) return deny(401, 'Đăng nhập để báo cáo nhé')

  const b = (await req.json().catch(() => ({}))) as { postId?: unknown; replyId?: unknown; reason?: unknown }
  const postId = typeof b.postId === 'string' ? b.postId : ''
  const replyId = typeof b.replyId === 'string' && b.replyId ? b.replyId : null
  if (!/^[\w-]{1,64}$/.test(postId) || (replyId && !/^[\w-]{1,64}$/.test(replyId)))
    return deny(400, 'bad request')
  if (!isReportReason(b.reason)) return deny(400, 'Chọn lý do báo cáo')
  if (!rateLimit(`freport:${viewer.uid}`, 20).ok) return deny(429, 'Bạn báo cáo hơi nhiều, thử lại sau nhé')

  const db = getAdminDb()!
  const postRef = postsCol(db).doc(postId)
  const targetRef = replyId ? postRef.collection('replies').doc(replyId) : postRef
  const reportRef = db.collection('forumReports').doc(`${viewer.uid}__${postId}__${replyId ?? 'post'}`)
  try {
    let hiddenNo: unknown = null
    let hiddenWishNo: unknown = null
    let hiddenWishId: unknown = null
    const result = await db.runTransaction(async (t) => {
      hiddenNo = null
      const [target, existing, post] = await Promise.all([t.get(targetRef), t.get(reportRef), t.get(postRef)])
      if (!target.exists) return 'not-found' as const
      if (target.get('uid') === viewer.uid) return 'own' as const
      if (existing.exists) return 'dup' as const
      const count = ((target.get('reportCount') as number | undefined) ?? 0) + 1
      t.set(reportRef, {
        type: replyId ? 'reply' : 'post',
        postId,
        replyId,
        uid: viewer.uid,
        reason: b.reason,
        resolved: false,
        createdAt: FieldValue.serverTimestamp(),
      })
      const patch: Record<string, unknown> = { reportCount: count }
      if (count >= AUTO_HIDE_REPORTS) {
        if (replyId && !target.get('hidden')) {
          patch.hidden = true
          t.update(postRef, { replyCount: FieldValue.increment(-1) })
        }
        if (!replyId && target.get('status') === 'live') {
          patch.status = 'hidden'
          patch.flagged = true
          writeStats(t, db, postDelta('live', 'hidden'))
        }
        hiddenNo = post.get('no')
        hiddenWishNo = post.get('wishNo')
        if (!replyId) hiddenWishId = post.get('wishId')
      }
      t.update(targetRef, patch)
      return 'ok' as const
    })
    if (hiddenWishId) await syncWishStory(db, hiddenWishId)
    if (hiddenNo) revalidatePost(hiddenNo, hiddenWishNo)
    if (result === 'not-found') return deny(404, 'Không tìm thấy nội dung')
    if (result === 'own') return deny(400, 'Bạn không thể báo cáo nội dung của chính mình.')
    return NextResponse.json({ ok: true, duplicate: result === 'dup' })
  } catch (e) {
    console.error('[forum/reports] failed', e)
    return deny(500, 'Không gửi được báo cáo, thử lại nhé')
  }
}
