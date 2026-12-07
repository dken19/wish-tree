import { NextResponse } from 'next/server'
import { FieldValue } from 'firebase-admin/firestore'
import { getAdminDb, isAdminConfigured } from '@/lib/firebase.admin'
import { rateLimit } from '@/lib/ratelimit'
import { containsProfanity } from '@/lib/profanity'
import { viewerFromRequest } from '@/lib/wishServer'
import { GROVE_LIMITS, cleanDesc, validateGroveName } from '@/lib/grove'
import { isLiveGrove, newInviteCode, pendingInvites, summary } from '@/lib/groveServer'

export const runtime = 'nodejs'

// CÂY CỦA TÔI (lib/grove) — mọi đường đều cần đăng nhập.
// GET  -> { groves: cây mình là thành viên, invites: lời mời đang chờ }
// POST { name, desc? } -> tạo cây (mình là chủ), trả { id }

function deny(status: number, error: string) {
  return NextResponse.json({ error }, { status })
}

export async function GET(req: Request) {
  if (!isAdminConfigured) return deny(503, 'Máy chủ chưa cấu hình lưu trữ (Firebase Admin)')
  const viewer = await viewerFromRequest(req)
  if (!viewer) return deny(401, 'Đăng nhập để xem cây của bạn nhé')
  const db = getAdminDb()!
  // memberUids array-contains: chỉ mục đơn trường tự có; lọc status + sort ở bộ nhớ
  const [snap, invites] = await Promise.all([
    db.collection('groves').where('memberUids', 'array-contains', viewer.uid).limit(100).get(),
    pendingInvites(db, viewer),
  ])
  const groves = snap.docs
    .filter(isLiveGrove)
    .map((d) => summary(d, viewer.uid))
    .sort((a, b) => Math.max(b.lastWishAt, b.createdAt) - Math.max(a.lastWishAt, a.createdAt))
  return NextResponse.json({ groves, invites })
}

export async function POST(req: Request) {
  if (!isAdminConfigured) return deny(503, 'Máy chủ chưa cấu hình lưu trữ (Firebase Admin)')
  const viewer = await viewerFromRequest(req, true)
  if (!viewer) return deny(401, 'Đăng nhập để trồng cây nhé')
  const body = (await req.json().catch(() => ({}))) as { name?: unknown; desc?: unknown }
  const v = validateGroveName(body.name)
  if (!v.ok) return deny(400, v.reason)
  const desc = cleanDesc(body.desc)
  if (containsProfanity(v.name) || containsProfanity(desc)) return deny(400, 'Có từ ngữ chưa phù hợp, sửa lại giúp mình nhé')
  if (!rateLimit(`grove-new:${viewer.uid}`, 5, 60 * 60_000).ok) return deny(429, 'Bạn trồng nhiều cây quá, nghỉ chút rồi thử lại nhé.')

  const db = getAdminDb()!
  const owned = await db.collection('groves').where('ownerUid', '==', viewer.uid).limit(50).get()
  if (owned.docs.filter(isLiveGrove).length >= GROVE_LIMITS.owned)
    return deny(409, `Mỗi người trồng tối đa ${GROVE_LIMITS.owned} cây`)

  const ref = db.collection('groves').doc()
  const batch = db.batch()
  batch.set(ref, {
    name: v.name,
    desc,
    ownerUid: viewer.uid,
    ownerName: viewer.name,
    inviteCode: newInviteCode(),
    memberUids: [viewer.uid],
    memberCount: 1,
    wishCount: 0,
    status: 'live',
    createdAt: FieldValue.serverTimestamp(),
  })
  batch.set(ref.collection('members').doc(viewer.uid), {
    name: viewer.name,
    photo: viewer.photo,
    role: 'owner',
    joinedAt: FieldValue.serverTimestamp(),
  })
  await batch.commit()
  return NextResponse.json({ id: ref.id })
}
