import { NextResponse } from 'next/server'
import { createHash } from 'node:crypto'
import { FieldValue } from 'firebase-admin/firestore'
import { getAdminAuth, getAdminDb, isAdminConfigured } from '@/lib/firebase.admin'
import { rateLimit } from '@/lib/ratelimit'
import { viewerFromRequest } from '@/lib/wishServer'
import { notify } from '@/lib/notify'
import { GROVE_PATH, cleanId, isEmail, isUserCode, normalizeUserCode } from '@/lib/grove'
import { groveRef, isMember, memberUids, uidFromCode } from '@/lib/groveServer'

export const runtime = 'nodejs'

// POST { target } : thành viên mời người khác bằng EMAIL hoặc MÃ NGƯỜI DÙNG (8 ký tự, hiện ở /tai-khoan).
// Tạo LỜI MỜI (groveInvites), người được mời phải bấm Nhận ở /cay-cua-toi — không ai bị kéo thẳng vào nhóm.
// Mời email: KHÔNG gửi thư (chưa có dịch vụ email) — lời mời hiện khi người đó đăng nhập Google bằng email ấy;
// nếu email đã có tài khoản thì báo luôn qua chuông. Không cho biết email có tài khoản hay chưa (tránh dò email).

function deny(status: number, error: string) {
  return NextResponse.json({ error }, { status })
}

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params
  if (!isAdminConfigured) return deny(503, 'Máy chủ chưa cấu hình lưu trữ (Firebase Admin)')
  if (!cleanId(id)) return deny(404, 'Không tìm thấy cây')
  const viewer = await viewerFromRequest(req, true)
  if (!viewer) return deny(401, 'Đăng nhập để mời bạn bè nhé')
  if (!rateLimit(`grove-invite:${viewer.uid}`, 30, 60 * 60_000).ok) return deny(429, 'Bạn mời nhiều quá, nghỉ chút rồi mời tiếp nhé.')

  const body = (await req.json().catch(() => ({}))) as { target?: unknown }
  const raw = typeof body.target === 'string' ? body.target.trim() : ''
  if (!raw) return deny(400, 'Nhập email hoặc mã người dùng nhé')

  const db = getAdminDb()!
  const g = await groveRef(db, id).get()
  if (!isMember(g, viewer.uid)) return deny(404, 'Không tìm thấy cây')

  let toUid: string | null = null
  let toEmail: string | null = null
  if (raw.includes('@')) {
    const email = raw.toLowerCase()
    if (!isEmail(email)) return deny(400, 'Email chưa đúng định dạng')
    if (email === viewer.email) return deny(400, 'Đây là email của bạn mà')
    toEmail = email
    try {
      toUid = (await getAdminAuth()!.getUserByEmail(email)).uid
    } catch {
      toUid = null // chưa có tài khoản: lời mời chờ tới khi người đó đăng nhập bằng email này
    }
  } else {
    const code = normalizeUserCode(raw)
    if (!isUserCode(code)) return deny(400, 'Mã người dùng gồm 8 ký tự, dạng ABCD-EFGH')
    toUid = await uidFromCode(db, code)
    if (!toUid) return deny(404, 'Không tìm thấy ai có mã này')
    if (toUid === viewer.uid) return deny(400, 'Đây là mã của bạn mà')
  }
  if (toUid && memberUids(g).includes(toUid)) return deny(409, 'Người này đã ở trong cây rồi')

  // id cố định theo (cây, người nhận) -> mời lại không tạo bản trùng, không spam chuông
  const who = toUid ?? `e_${createHash('sha256').update(toEmail!).digest('hex').slice(0, 24)}`
  const ref = db.collection('groveInvites').doc(`${id}__${who}`)
  const fresh = await db.runTransaction(async (t) => {
    const cur = await t.get(ref)
    if (cur.exists && cur.get('status') === 'pending') return false
    t.set(ref, {
      groveId: id,
      groveName: String(g.get('name') ?? ''),
      toUid,
      toEmail,
      fromUid: viewer.uid,
      fromName: viewer.name,
      status: 'pending',
      createdAt: FieldValue.serverTimestamp(),
    })
    return true
  })
  if (fresh && toUid)
    await notify(db, [
      {
        uid: toUid,
        type: 'grove-invite',
        actor: viewer.name,
        href: GROVE_PATH,
        title: String(g.get('name') ?? ''),
        key: `ginv__${id}__${toUid}`,
      },
    ])
  return NextResponse.json({
    ok: true,
    message: fresh
      ? toEmail
        ? 'Đã gửi lời mời. Người đó sẽ thấy lời mời khi đăng nhập Google bằng email này.'
        : 'Đã gửi lời mời. Người đó sẽ nhận thông báo để bấm nhận.'
      : 'Người này đã có lời mời đang chờ rồi.',
  })
}
