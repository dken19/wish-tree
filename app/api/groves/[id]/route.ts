import { NextResponse } from 'next/server'
import { FieldValue } from 'firebase-admin/firestore'
import { getAdminDb, isAdminConfigured } from '@/lib/firebase.admin'
import { rateLimit } from '@/lib/ratelimit'
import { containsProfanity } from '@/lib/profanity'
import { viewerFromRequest } from '@/lib/wishServer'
import { cleanDesc, cleanId, validateGroveName } from '@/lib/grove'
import { detail, groveRef, isLiveGrove, isMember, newInviteCode, preview } from '@/lib/groveServer'

export const runtime = 'nodejs'

// 1 cây (lib/grove). CHỈ thành viên xem được điều ước.
// GET ?moi=<mã>  -> thành viên: { grove: GroveDetail } · người ngoài có đúng mã: { preview } · còn lại 404
// PATCH          -> chủ: { name?, desc? } | { action: 'reset-code' } | { action: 'remove', uid }; thành viên: { action: 'leave' }
// DELETE         -> chủ xoá cây (status deleted, giữ dữ liệu để admin xử lý nếu cần)

function deny(status: number, error: string) {
  return NextResponse.json({ error }, { status })
}

export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params
  if (!isAdminConfigured) return deny(503, 'Máy chủ chưa cấu hình lưu trữ (Firebase Admin)')
  if (!cleanId(id)) return deny(404, 'Không tìm thấy cây')
  const viewer = await viewerFromRequest(req)
  if (!viewer) return deny(401, 'Đăng nhập để xem cây nhé')
  const db = getAdminDb()!
  const d = await groveRef(db, id).get()
  if (!isLiveGrove(d)) return deny(404, 'Không tìm thấy cây')
  if (isMember(d, viewer.uid)) return NextResponse.json({ grove: await detail(db, d, viewer) })
  const code = new URL(req.url).searchParams.get('moi')
  // không lộ cây có tồn tại hay không với người không có mã đúng
  if (code && code === d.get('inviteCode')) return NextResponse.json({ preview: preview(d) })
  return deny(404, 'Không tìm thấy cây, hoặc bạn chưa là thành viên')
}

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params
  if (!isAdminConfigured) return deny(503, 'Máy chủ chưa cấu hình lưu trữ (Firebase Admin)')
  if (!cleanId(id)) return deny(404, 'Không tìm thấy cây')
  const viewer = await viewerFromRequest(req, true)
  if (!viewer) return deny(401, 'Đăng nhập để tiếp tục nhé')
  if (!rateLimit(`grove-edit:${viewer.uid}`, 30, 60_000).ok) return deny(429, 'Bạn thao tác hơi nhanh, chậm lại chút nhé.')
  const body = (await req.json().catch(() => ({}))) as { name?: unknown; desc?: unknown; action?: unknown; uid?: unknown }
  const db = getAdminDb()!
  const ref = groveRef(db, id)
  const d = await ref.get()
  if (!isMember(d, viewer.uid)) return deny(404, 'Không tìm thấy cây')
  const owner = d.get('ownerUid') === viewer.uid

  if (body.action === 'leave') {
    if (owner) return deny(400, 'Bạn là chủ cây. Muốn rời thì xoá cây nhé.')
    await db.runTransaction(async (t) => {
      t.update(ref, { memberUids: FieldValue.arrayRemove(viewer.uid), memberCount: FieldValue.increment(-1) })
      t.delete(ref.collection('members').doc(viewer.uid))
    })
    return NextResponse.json({ ok: true })
  }

  if (!owner) return deny(403, 'Chỉ chủ cây mới làm được việc này')

  if (body.action === 'reset-code') {
    const inviteCode = newInviteCode()
    await ref.update({ inviteCode })
    return NextResponse.json({ inviteCode })
  }

  if (body.action === 'remove') {
    if (!cleanId(body.uid) || body.uid === viewer.uid) return deny(400, 'Thành viên không hợp lệ')
    const uid = body.uid
    const was = await db.runTransaction(async (t) => {
      const cur = await t.get(ref)
      const uids = (cur.get('memberUids') as string[] | undefined) ?? []
      if (!uids.includes(uid)) return false
      t.update(ref, { memberUids: FieldValue.arrayRemove(uid), memberCount: FieldValue.increment(-1) })
      t.delete(ref.collection('members').doc(uid))
      return true
    })
    return was ? NextResponse.json({ ok: true }) : deny(404, 'Người này không còn trong cây')
  }

  const patch: Record<string, unknown> = {}
  if (body.name !== undefined) {
    const v = validateGroveName(body.name)
    if (!v.ok) return deny(400, v.reason)
    patch.name = v.name
  }
  if (body.desc !== undefined) patch.desc = cleanDesc(body.desc)
  if (!Object.keys(patch).length) return deny(400, 'Không có gì để cập nhật')
  if (Object.values(patch).some((x) => containsProfanity(String(x)))) return deny(400, 'Có từ ngữ chưa phù hợp, sửa lại giúp mình nhé')
  await ref.update(patch)
  return NextResponse.json({ ok: true, ...patch })
}

export async function DELETE(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params
  if (!isAdminConfigured) return deny(503, 'Máy chủ chưa cấu hình lưu trữ (Firebase Admin)')
  if (!cleanId(id)) return deny(404, 'Không tìm thấy cây')
  const viewer = await viewerFromRequest(req, true)
  if (!viewer) return deny(401, 'Đăng nhập để tiếp tục nhé')
  const ref = groveRef(getAdminDb()!, id)
  const d = await ref.get()
  if (!isLiveGrove(d) || d.get('ownerUid') !== viewer.uid) return deny(404, 'Không tìm thấy cây')
  await ref.update({ status: 'deleted', deletedAt: FieldValue.serverTimestamp() })
  return NextResponse.json({ ok: true })
}
