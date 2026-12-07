import { NextResponse } from 'next/server'
import { wishDelta, writeStats } from '@/lib/siteStatsServer'
import { FieldValue } from 'firebase-admin/firestore'
import { getAdminDb, isAdminConfigured } from '@/lib/firebase.admin'
import { rateLimit } from '@/lib/ratelimit'
import { readWishImage, isProgress, isShareKey, isVisibility, privateWishPath } from '@/lib/wishMeta'
import { findPublicWish, millis, newShareKey, onePublicMessage, viewerFromRequest } from '@/lib/wishServer'
import { isWishSkin } from '@/lib/wishSkins'
import { isWishFrame } from '@/lib/wishFrames'
import { readCounts } from '@/lib/reactions'
import { revalidateWishPage } from '@/lib/wishDetail'
import { revalidatePath } from 'next/cache'
import { notifyFollowers } from '@/lib/journeyServer'
import { readSteps } from '@/lib/journey'
import type { DocumentSnapshot } from 'firebase-admin/firestore'

export const runtime = 'nodejs'

/** Số điều ước tối đa trả về cho 1 tài khoản (đủ dư cho người dùng thật). */
const MAX_OWN = 500

function deny(status: number, error: string) {
  return NextResponse.json({ error }, { status })
}

function ownItem(d: DocumentSnapshot) {
  const x = d.data() ?? {}
  return {
    id: d.id,
    no: typeof x.no === 'number' ? x.no : null,
    text: String(x.text ?? ''),
    image: readWishImage(x.image),
    theme: String(x.theme ?? ''),
    // trạng thái duyệt (bị báo cáo tự ẩn -> 'pending' + flagged)
    status: String(x.status ?? 'pending'),
    flagged: Boolean(x.flagged),
    held: Boolean(x.held),
    visibility: x.status === 'private' ? 'private' : 'public',
    // link bí mật CHỈ trả cho chủ (route này luôn lọc theo uid)
    privateUrl: x.status === 'private' && isShareKey(x.shareKey) ? privateWishPath(x.shareKey) : null,
    progress: isProgress(x.progress) ? x.progress : 'trying',
    achievedAt: millis(x.achievedAt),
    skin: isWishSkin(x.skin) ? x.skin : null,
    frame: isWishFrame(x.frame) ? x.frame : null,
    reactions: readCounts(x.reactions),
    steps: readSteps(x.steps),
    followCount: typeof x.followCount === 'number' && x.followCount > 0 ? x.followCount : 0,
    commentCount: typeof x.commentCount === 'number' ? x.commentCount : 0,
    createdAt: millis(x.createdAt),
  }
}

// GET: mọi điều ước của CHÍNH người đăng nhập (mọi trạng thái duyệt), mới -> cũ.
// where('uid') đơn trường -> không cần composite index; sort trong bộ nhớ.
// GET ?id=… : chỉ 1 điều ước đó nếu là của mình (trang chi tiết dùng để hiện bảng chỉnh), không thì items rỗng.
export async function GET(req: Request) {
  if (!isAdminConfigured) return NextResponse.json({ items: [], configured: false })
  const viewer = await viewerFromRequest(req)
  if (!viewer) return deny(401, 'Đăng nhập để xem điều ước của bạn nhé')

  const col = getAdminDb()!.collection('wishes')
  const one = new URL(req.url).searchParams.get('id')
  if (one) {
    if (one.includes('/')) return NextResponse.json({ items: [], configured: true })
    const d = await col.doc(one).get()
    const mine = d.exists && d.get('uid') === viewer.uid
    return NextResponse.json({ items: mine ? [ownItem(d)] : [], configured: true })
  }

  const snap = await col.where('uid', '==', viewer.uid).limit(MAX_OWN).get()
  const items = snap.docs.map(ownItem).sort((a, b) => b.createdAt - a.createdAt)
  return NextResponse.json({ items, configured: true })
}

// PATCH { id, progress?: 'trying'|'achieved', skin?: WishSkinKey, visibility?: 'public'|'private' } — CHỈ chủ điều ước (uid khớp).
// progress = tiến độ tự đánh dấu; skin = giao diện trang chi tiết; visibility = công khai (status approved)
// hoặc riêng tư (status private + shareKey, chỉ mở qua link bí mật). Chỉ đổi được khi ước đang approved/private
// (chờ duyệt / bị gỡ / xàm xí / bị báo cáo tạm ẩn là quyết định của admin -> không cho chủ tự đưa lên).
export async function PATCH(req: Request) {
  if (!isAdminConfigured) return deny(503, 'Máy chủ chưa cấu hình lưu trữ (Firebase Admin)')
  const viewer = await viewerFromRequest(req, true)
  if (!viewer) return deny(401, 'Đăng nhập để cập nhật điều ước nhé')

  const body = (await req.json().catch(() => ({}))) as { id?: unknown; progress?: unknown; skin?: unknown; frame?: unknown; visibility?: unknown }
  const id = typeof body.id === 'string' ? body.id : ''
  if (!id || id.includes('/')) return deny(400, 'Thiếu điều ước')
  const hasProgress = body.progress !== undefined
  const hasSkin = body.skin !== undefined
  const hasVis = body.visibility !== undefined
  const hasFrame = body.frame !== undefined
  if (hasFrame && !isWishFrame(body.frame)) return deny(400, 'Khung không hợp lệ')
  if (!hasProgress && !hasSkin && !hasVis && !hasFrame) return deny(400, 'Không có gì để cập nhật')
  if (hasVis && !isVisibility(body.visibility)) return deny(400, 'Chế độ hiển thị không hợp lệ')
  if (hasProgress && !isProgress(body.progress)) return deny(400, 'Trạng thái không hợp lệ')
  if (hasSkin && !isWishSkin(body.skin)) return deny(400, 'Giao diện không hợp lệ')
  if (!rateLimit(`progress:${viewer.uid}`, 40).ok)
    return deny(429, 'Bạn đổi hơi nhanh, nghỉ chút rồi thử lại nhé.')

  const ref = getAdminDb()!.collection('wishes').doc(id)
  const doc = await ref.get()
  // Không lộ điều ước của người khác: không phải của mình cũng trả 404
  if (!doc.exists || doc.get('uid') !== viewer.uid) return deny(404, 'Không tìm thấy điều ước')

  const patch: Record<string, unknown> = {}
  const achieved = body.progress === 'achieved'
  if (hasProgress) {
    patch.progress = body.progress
    patch.achievedAt = achieved ? FieldValue.serverTimestamp() : FieldValue.delete()
  }
  if (hasSkin) patch.skin = body.skin
  if (hasFrame) patch.frame = body.frame
  let shareKey: string | null = isShareKey(doc.get('shareKey')) ? doc.get('shareKey') : null
  if (hasVis) {
    const st = doc.get('status')
    if ((st !== 'approved' && st !== 'private') || doc.get('flagged'))
      return deny(409, 'Điều ước đang chờ duyệt hoặc tạm ẩn nên chưa đổi chế độ được')
    if (body.visibility === 'public' && st !== 'approved') {
      // luật 1 ước công khai / người: đang treo ước khác thì không công khai thêm được
      const cur = await findPublicWish(getAdminDb()!, viewer.uid, id)
      if (cur) return deny(409, onePublicMessage(cur.no, false))
    }
    patch.status = body.visibility === 'private' ? 'private' : 'approved'
    // giữ shareKey cũ khi quay lại riêng tư -> link đã gửi bạn bè vẫn mở được
    if (body.visibility === 'private' && !shareKey) patch.shareKey = shareKey = newShareKey()
  }
  // + số đếm toàn trang (đổi công khai/riêng tư, Đã đạt) trong cùng batch; điều kiện lastUpdateTime:
  // doc đổi giữa lúc đọc và ghi (vd admin vừa ẩn) -> từ chối thay vì cộng/trừ sai
  const db = getAdminDb()!
  const batch = db.batch()
  batch.update(ref, patch, { lastUpdateTime: doc.updateTime! })
  writeStats(batch, db, wishDelta(doc.data(), {
    status: patch.status ?? doc.get('status'),
    progress: hasProgress ? body.progress : doc.get('progress'),
  }))
  try {
    await batch.commit()
  } catch {
    return deny(409, 'Điều ước vừa thay đổi, tải lại trang rồi thử lại nhé')
  }
  revalidateWishPage(doc.get('no'), shareKey)
  if (hasProgress || hasVis) {
    try {
      revalidatePath('/uoc-thanh') // Bảng Ước Thành
    } catch {}
  }
  // vừa chuyển sang "Đã đạt được" -> báo những người đồng hành (id cố định: bấm qua lại không spam)
  if (achieved && doc.get('progress') !== 'achieved')
    await notifyFollowers(getAdminDb()!, doc, 'wish-achieved', 'Điều ước đã thành sự thật', `achieved__${id}`)
  return NextResponse.json({
    ok: true,
    ...(hasVis
      ? { visibility: body.visibility, privateUrl: body.visibility === 'private' && shareKey ? privateWishPath(shareKey) : null }
      : {}),
    ...(hasProgress ? { progress: body.progress, achievedAt: achieved ? Date.now() : 0 } : {}),
    ...(hasSkin ? { skin: body.skin } : {}),
    ...(hasFrame ? { frame: body.frame } : {}),
  })
}
