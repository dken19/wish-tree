import { NextResponse } from 'next/server'
import { FieldValue } from 'firebase-admin/firestore'
import { getAdminDb, isAdminConfigured } from '@/lib/firebase.admin'
import { validateComment } from '@/lib/profanity'
import { rateLimit } from '@/lib/ratelimit'
import { millis, viewerFromRequest } from '@/lib/wishServer'
import { adminDisplayName } from '@/lib/adminAuth'
import { isLiveStatus, isShareKey, privateWishPath } from '@/lib/wishMeta'
import { notify } from '@/lib/notify'
import { bumpStat, readBadge } from '@/lib/badgeServer'
import { isBadgeKey } from '@/lib/badges'
import { isStickerKey } from '@/lib/stickers'

export const runtime = 'nodejs'

const MAX_LIST = 200

function deny(status: number, error: string) {
  return NextResponse.json({ error }, { status })
}

// GET: bình luận (chưa bị ẩn) của 1 điều ước ĐÃ ĐĂNG, cũ -> mới. Ai cũng đọc được.
// Gửi kèm Bearer token (không bắt buộc) để biết bình luận nào là của mình (`mine`).
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params
  if (!isAdminConfigured) return NextResponse.json({ items: [] })
  const db = getAdminDb()!
  const wish = await db.collection('wishes').doc(id).get()
  if (!wish.exists || !isLiveStatus(wish.get('status'))) return deny(404, 'Không tìm thấy điều ước')

  const viewer = await viewerFromRequest(req)
  const snap = await wish.ref.collection('comments').orderBy('createdAt', 'asc').limit(MAX_LIST).get()
  const items = snap.docs
    .filter((d) => !d.get('hidden'))
    .map((d) => ({
      id: d.id,
      text: String(d.get('text') ?? ''),
      sticker: isStickerKey(d.get('sticker')) ? d.get('sticker') : null,
      badge: !d.get('staff') && isBadgeKey(d.get('badge')) ? d.get('badge') : null,
      // bình luận của admin: tên hiển thị lấy theo env lúc ĐỌC -> đổi tên là đổi cho mọi bình luận cũ
      author: d.get('staff') ? adminDisplayName() : String(d.get('author') ?? 'Người dùng'),
      photo: !d.get('staff') && d.get('photo') ? String(d.get('photo')) : null,
      staff: Boolean(d.get('staff')),
      createdAt: millis(d.get('createdAt')),
      mine: Boolean(viewer && viewer.uid === d.get('uid')),
    }))
  return NextResponse.json({ items })
}

// POST { text }: bình luận — CHỈ người đăng nhập (verifyIdToken), lọc từ + rate-limit theo uid.
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params
  if (!isAdminConfigured) return deny(503, 'Máy chủ chưa cấu hình lưu trữ (Firebase Admin)')

  const viewer = await viewerFromRequest(req, true)
  if (!viewer) return deny(401, 'Đăng nhập để bình luận nhé')

  const body = (await req.json().catch(() => ({}))) as { text?: unknown; sticker?: unknown }
  const text = String(body.text ?? '').trim()
  // nhãn dán (lib/stickers): chỉ nhận key hợp lệ; có nhãn dán thì chữ được phép trống
  const sticker = isStickerKey(body.sticker) ? body.sticker : null
  if (!(sticker && !text)) {
    const v = validateComment(text, { skipWords: viewer.admin })
    if (!v.ok) return deny(400, v.reason)
  }

  if (!rateLimit(`comment:${viewer.uid}`, 10).ok)
    return deny(429, 'Bạn bình luận hơi nhanh, nghỉ chút rồi quay lại nhé.')

  // Admin bình luận dưới tên đẹp (không lộ tên/ảnh Google); cờ staff do SERVER đặt -> người khác không giả được.
  const author = viewer.admin ? adminDisplayName() : viewer.name
  const photo = viewer.admin ? null : viewer.photo

  const db = getAdminDb()!
  const wishRef = db.collection('wishes').doc(id)
  const ref = wishRef.collection('comments').doc()
  const badge = viewer.admin ? null : await readBadge(db, viewer.uid)
  let owner: { uid: string; href: string; text: string } | null = null
  try {
    await db.runTransaction(async (t) => {
      const w = await t.get(wishRef)
      if (!w.exists || !isLiveStatus(w.get('status'))) throw new Error('not-found')
      const ou = w.get('uid')
      const key = w.get('shareKey')
      const href =
        w.get('status') === 'private' && isShareKey(key) ? privateWishPath(key) : `/dieu-uoc/${w.get('no') ?? ''}`
      owner = typeof ou === 'string' && ou ? { uid: ou, href, text: String(w.get('text') ?? '') } : null
      t.set(ref, {
        text,
        ...(sticker ? { sticker } : {}),
        ...(badge ? { badge } : {}),
        uid: viewer.uid,
        author,
        ...(photo ? { photo } : {}),
        ...(viewer.admin ? { staff: true } : {}),
        hidden: false,
        reportCount: 0,
        createdAt: FieldValue.serverTimestamp(),
      })
      t.update(wishRef, { commentCount: FieldValue.increment(1) })
    })
  } catch {
    return deny(404, 'Không tìm thấy điều ước')
  }
  const o = owner as { uid: string; href: string; text: string } | null
  // nhiệm vụ "Người Gửi Lời Chúc": chỉ tính bình luận dưới ước của NGƯỜI KHÁC
  if (!o || o.uid !== viewer.uid) await bumpStat(db, viewer.uid, 'comments')
  if (o && o.uid !== viewer.uid)
    await notify(db, [
      { uid: o.uid, type: 'wish-comment', actor: author, href: o.href, title: o.text, text: text || 'đã gửi một nhãn dán' },
    ])
  return NextResponse.json({
    ok: true,
    item: { id: ref.id, text, sticker, badge, author, photo, staff: viewer.admin, createdAt: Date.now(), mine: true },
  })
}
