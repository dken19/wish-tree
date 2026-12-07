import { NextResponse } from 'next/server'
import { getAdminDb, isAdminConfigured } from '@/lib/firebase.admin'
import { rateLimit } from '@/lib/ratelimit'
import { viewerFromRequest } from '@/lib/wishServer'
import { notify } from '@/lib/notify'
import { cleanId, grovePath } from '@/lib/grove'
import { joinGrove } from '@/lib/groveServer'

export const runtime = 'nodejs'

// POST { code } : vào cây bằng LINK MỜI (mã trong link). Đã là thành viên -> ok luôn.
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params
  if (!isAdminConfigured) return NextResponse.json({ error: 'Máy chủ chưa cấu hình lưu trữ (Firebase Admin)' }, { status: 503 })
  if (!cleanId(id)) return NextResponse.json({ error: 'Không tìm thấy cây' }, { status: 404 })
  const viewer = await viewerFromRequest(req, true)
  if (!viewer) return NextResponse.json({ error: 'Đăng nhập để vào cây nhé' }, { status: 401 })
  if (!rateLimit(`grove-join:${viewer.uid}`, 20, 10 * 60_000).ok)
    return NextResponse.json({ error: 'Bạn thử hơi nhiều lần, nghỉ chút nhé.' }, { status: 429 })
  const body = (await req.json().catch(() => ({}))) as { code?: unknown }
  const code = typeof body.code === 'string' ? body.code : ''
  const db = getAdminDb()!
  const res = await joinGrove(db, id, viewer, (d) => (code && code === d.get('inviteCode') ? null : 'Link mời đã hết hạn. Xin người trong cây gửi link mới nhé.'))
  if ('error' in res) return NextResponse.json({ error: res.error }, { status: 403 })
  if (res.joined)
    await notify(db, [
      {
        uid: String(res.grove.get('ownerUid')),
        type: 'grove-join',
        actor: viewer.name,
        href: grovePath(id),
        title: String(res.grove.get('name') ?? ''),
        key: `gjoin__${id}__${viewer.uid}`,
      },
    ])
  return NextResponse.json({ ok: true })
}
