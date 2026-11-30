import { NextResponse } from 'next/server'
import { FieldValue } from 'firebase-admin/firestore'
import { getAdminDb, isAdminConfigured } from '@/lib/firebase.admin'
import { rateLimit } from '@/lib/ratelimit'
import { viewerFromRequest } from '@/lib/wishServer'
import { postsCol } from '@/lib/forumServer'
import { postPath } from '@/lib/forum'
import { notify } from '@/lib/notify'
import { bumpStat } from '@/lib/badgeServer'

export const runtime = 'nodejs'

function deny(status: number, error: string) {
  return NextResponse.json({ error }, { status })
}

// POST: bật/tắt "Ôm một cái" (đồng cảm) — chỉ người đăng nhập; doc hugs/{uid} + hugCount ±1 (transaction).
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params
  if (!isAdminConfigured) return deny(503, 'Máy chủ chưa cấu hình lưu trữ')
  if (!/^[\w-]{1,64}$/.test(id)) return deny(400, 'bad request')
  const viewer = await viewerFromRequest(req, true)
  if (!viewer) return deny(401, 'Đăng nhập để gửi một cái ôm nhé')
  if (!rateLimit(`hug:${viewer.uid}`, 60).ok) return deny(429, 'Chậm lại chút nhé')

  const db = getAdminDb()!
  const postRef = postsCol(db).doc(id)
  const hugRef = postRef.collection('hugs').doc(viewer.uid)
  try {
    const res = await db.runTransaction(async (t) => {
      const [p, h] = await Promise.all([t.get(postRef), t.get(hugRef)])
      if (!p.exists || p.get('status') !== 'live') throw new Error('not-found')
      const cur = (p.get('hugCount') as number | undefined) ?? 0
      // bỏ ôm = GIỮ doc với on:false (không xoá) -> ôm lại không tính thêm nhiệm vụ / không spam thông báo
      if (h.exists && h.get('on') !== false) {
        t.set(hugRef, { on: false, updatedAt: FieldValue.serverTimestamp() }, { merge: true })
        t.update(postRef, { hugCount: FieldValue.increment(-1) })
        return { hugged: false, hugCount: Math.max(0, cur - 1) }
      }
      const first = !h.exists
      t.set(hugRef, { on: true, ...(first ? { createdAt: FieldValue.serverTimestamp() } : {}) }, { merge: true })
      t.update(postRef, { hugCount: FieldValue.increment(1) })
      return { hugged: true, first, hugCount: cur + 1, owner: p.get('uid') as unknown, no: p.get('no') as unknown, title: String(p.get('title') ?? '') }
    })
    // nhiệm vụ "Trao Yêu Thương": mỗi bài tính 1 lần, không tính bài của mình
    if (res.hugged && 'first' in res && res.first && res.owner !== viewer.uid) await bumpStat(db, viewer.uid, 'hugs')
    // thông báo chủ bài (1 thông báo / người ôm / bài: id cố định, bấm lại không spam)
    if (res.hugged && 'owner' in res && typeof res.owner === 'string' && res.owner !== viewer.uid && typeof res.no === 'number')
      await notify(db, [
        { uid: res.owner, type: 'post-hug', actor: viewer.name, href: postPath(res.no), title: res.title, key: `hug__${id}__${viewer.uid}` },
      ])
    return NextResponse.json({ ok: true, hugged: res.hugged, hugCount: res.hugCount })
  } catch {
    return deny(404, 'Không tìm thấy bài')
  }
}
