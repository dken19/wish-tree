import { NextResponse } from 'next/server'
import { FieldValue } from 'firebase-admin/firestore'
import { getAdminDb, isAdminConfigured } from '@/lib/firebase.admin'
import { viewerFromRequest } from '@/lib/wishServer'
import { notify } from '@/lib/notify'
import { cleanId, grovePath } from '@/lib/grove'
import { inviteIsFor, joinGrove } from '@/lib/groveServer'

export const runtime = 'nodejs'

// POST { accept: boolean } : nhận / từ chối lời mời vào cây (chỉ người được mời — theo uid hoặc email đã xác minh).
export async function POST(req: Request, ctx: { params: Promise<{ iid: string }> }) {
  const { iid } = await ctx.params
  if (!isAdminConfigured) return NextResponse.json({ error: 'Máy chủ chưa cấu hình lưu trữ (Firebase Admin)' }, { status: 503 })
  // id lời mời = `<gid>__<uid | e_hash>` (~50 ký tự)
  if (!cleanId(iid)) return NextResponse.json({ error: 'Không tìm thấy lời mời' }, { status: 404 })
  const viewer = await viewerFromRequest(req, true)
  if (!viewer) return NextResponse.json({ error: 'Đăng nhập để tiếp tục nhé' }, { status: 401 })
  const body = (await req.json().catch(() => ({}))) as { accept?: unknown }
  const db = getAdminDb()!
  const ref = db.collection('groveInvites').doc(iid)
  const inv = await ref.get()
  if (!inv.exists || inv.get('status') !== 'pending' || !inviteIsFor(inv, viewer))
    return NextResponse.json({ error: 'Lời mời không còn nữa' }, { status: 404 })
  const gid = String(inv.get('groveId') ?? '')

  if (body.accept !== true) {
    await ref.update({ status: 'declined', answeredAt: FieldValue.serverTimestamp() })
    return NextResponse.json({ ok: true })
  }
  const res = await joinGrove(db, gid, viewer, () => null)
  if ('error' in res) {
    await ref.update({ status: 'expired', answeredAt: FieldValue.serverTimestamp() })
    return NextResponse.json({ error: res.error }, { status: 409 })
  }
  await ref.update({ status: 'accepted', toUid: viewer.uid, answeredAt: FieldValue.serverTimestamp() })
  const from = String(inv.get('fromUid') ?? '')
  if (res.joined && from)
    await notify(db, [
      {
        uid: from,
        type: 'grove-join',
        actor: viewer.name,
        href: grovePath(gid),
        title: String(res.grove.get('name') ?? ''),
        key: `gjoin__${gid}__${viewer.uid}`,
      },
    ])
  return NextResponse.json({ ok: true, id: gid })
}
