import { NextResponse } from 'next/server'
import { FieldValue } from 'firebase-admin/firestore'
import { getAdminDb, isAdminConfigured } from '@/lib/firebase.admin'
import { rateLimit } from '@/lib/ratelimit'
import { viewerFromRequest } from '@/lib/wishServer'
import { adminDisplayName } from '@/lib/adminAuth'
import { validateReply } from '@/lib/forum'
import { isStickerKey } from '@/lib/stickers'
import { postsCol, publicReply, revalidatePost } from '@/lib/forumServer'
import { bumpStat, readBadge } from '@/lib/badgeServer'
import { postPath } from '@/lib/forum'
import { notify, type Notif } from '@/lib/notify'

export const runtime = 'nodejs'

const MAX_LIST = 300

function deny(status: number, error: string) {
  return NextResponse.json({ error }, { status })
}

// GET: phản hồi (chưa ẩn) của 1 bài, cũ -> mới + `hugged` (mình đã "ôm" bài chưa) + `mine` (bài của mình).
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params
  if (!isAdminConfigured) return NextResponse.json({ items: [], hugged: false, mine: false })
  if (!/^[\w-]{1,64}$/.test(id)) return deny(400, 'bad request')
  const ref = postsCol(getAdminDb()!).doc(id)
  const [post, viewer] = await Promise.all([ref.get(), viewerFromRequest(req)])
  if (!post.exists || post.get('status') !== 'live') return deny(404, 'Không tìm thấy bài')

  const [snap, hug] = await Promise.all([
    ref.collection('replies').orderBy('createdAt', 'asc').limit(MAX_LIST).get(),
    viewer ? ref.collection('hugs').doc(viewer.uid).get() : null,
  ])
  const items = snap.docs.filter((d) => !d.get('hidden')).map((d) => publicReply(d, viewer?.uid ?? null))
  return NextResponse.json({
    items,
    hugged: Boolean(hug?.exists && hug.get('on') !== false),
    mine: Boolean(viewer && post.get('uid') === viewer.uid),
    hugCount: post.get('hugCount') ?? 0,
  })
}

// POST { text, anon }: phản hồi — CHỈ người đăng nhập (strict), lọc từ, rate-limit theo uid.
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params
  if (!isAdminConfigured) return deny(503, 'Máy chủ chưa cấu hình lưu trữ')
  if (!/^[\w-]{1,64}$/.test(id)) return deny(400, 'bad request')
  const viewer = await viewerFromRequest(req, true)
  if (!viewer) return deny(401, 'Đăng nhập để phản hồi nhé')

  const b = (await req.json().catch(() => ({}))) as { text?: unknown; anon?: unknown; sticker?: unknown }
  const text = String(b.text ?? '').replace(/\r\n?/g, '\n').replace(/\n{3,}/g, '\n\n').trim()
  // nhãn dán (lib/stickers): có nhãn dán thì chữ được phép trống
  const sticker = isStickerKey(b.sticker) ? b.sticker : null
  if (!(sticker && !text)) {
    const v = validateReply(text, { skipWords: viewer.admin })
    if (!v.ok) return deny(400, v.reason)
  }
  if (!rateLimit(`reply:${viewer.uid}`, 12).ok)
    return deny(429, 'Bạn phản hồi hơi nhanh, nghỉ chút rồi quay lại nhé.')

  const db = getAdminDb()!
  const postRef = postsCol(db).doc(id)
  const ref = postRef.collection('replies').doc()
  const anon = b.anon === true && !viewer.admin
  // huy hiệu hiện cạnh tên (không áp cho hồi âm ẩn danh / người giữ cây)
  const badge = anon || viewer.admin ? null : await readBadge(db, viewer.uid)
  let no: unknown = null
  let op = false
  let ownerUid: string | null = null
  let postTitle = ''
  try {
    await db.runTransaction(async (t) => {
      const p = await t.get(postRef)
      if (!p.exists || p.get('status') !== 'live') throw new Error('not-found')
      no = p.get('no')
      op = p.get('uid') === viewer.uid
      ownerUid = typeof p.get('uid') === 'string' ? p.get('uid') : null
      postTitle = String(p.get('title') ?? '')
      t.set(ref, {
        text,
        ...(sticker ? { sticker } : {}),
        ...(badge ? { badge } : {}),
        uid: viewer.uid,
        author: viewer.name,
        ...(viewer.photo ? { photo: viewer.photo } : {}),
        anon,
        op,
        ...(viewer.admin ? { staff: true } : {}),
        hidden: false,
        reportCount: 0,
        createdAt: FieldValue.serverTimestamp(),
      })
      t.update(postRef, {
        replyCount: FieldValue.increment(1),
        lastActivityAt: FieldValue.serverTimestamp(),
      })
    })
  } catch {
    return deny(404, 'Không tìm thấy bài')
  }
  revalidatePost(no)
  // nhiệm vụ "Tri Kỷ": chỉ tính hồi âm bài của NGƯỜI KHÁC
  if (!op) await bumpStat(db, viewer.uid, 'replies')

  // Thông báo: chủ bài + những người đã hồi âm trước đó (trừ chính mình). Chủ bài đăng ẩn danh
  // hồi âm -> hiện "Chủ bài" thay tên.
  const actor = viewer.admin ? adminDisplayName() : anon ? (op ? 'Chủ bài' : null) : viewer.name
  const href = typeof no === 'number' ? `${postPath(no)}#hoi-am` : '/tam-su'
  const out: Notif[] = []
  if (ownerUid && ownerUid !== viewer.uid)
    out.push({ uid: ownerUid, type: 'post-reply', actor, href, title: postTitle, text: text || 'đã gửi một nhãn dán' })
  try {
    const prev = await postRef.collection('replies').orderBy('createdAt', 'desc').limit(50).get()
    const seen = new Set([viewer.uid, ownerUid])
    for (const d of prev.docs) {
      const u = d.get('uid')
      if (typeof u !== 'string' || seen.has(u)) continue
      seen.add(u)
      out.push({ uid: u, type: 'thread-reply', actor, href, title: postTitle, text: text || 'đã gửi một nhãn dán' })
    }
  } catch {}
  await notify(db, out)

  return NextResponse.json({
    ok: true,
    item: {
      id: ref.id,
      text,
      sticker,
      author: viewer.admin ? adminDisplayName() : anon ? null : viewer.name,
      photo: anon || viewer.admin ? null : viewer.photo,
      op,
      staff: viewer.admin,
      badge,
      createdAt: Date.now(),
      mine: true,
    },
  })
}
