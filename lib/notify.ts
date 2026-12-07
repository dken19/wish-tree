// Server-only: THÔNG BÁO trong web (chuông). Collection `notifications/{id}`:
// { uid (người nhận), type, actor (tên | null = ẩn danh), href, title (tên bài/lời ước rút gọn),
//   text (trích nội dung), read, createdAt }. Client KHÔNG đọc collection này — qua /api/notifications.
// REALTIME: mỗi lần ghi còn chạm doc nhỏ `notifyPing/{uid}` { at }; client đã đăng nhập nghe ĐÚNG doc của
// mình (rules: chỉ chủ uid đọc) -> đổi thì gọi lại /api/notifications. 1 lượt đọc / lần có thông báo.
// Ghi kiểu "bắn rồi quên": lỗi thông báo không bao giờ làm hỏng hành động chính.
import 'server-only'
import { FieldValue, type Firestore } from 'firebase-admin/firestore'

export type NotifType =
  | 'post-reply'
  | 'thread-reply'
  | 'post-hug'
  | 'wish-comment'
  | 'wish-reaction'
  // Hành trình điều ước (lib/journey): có người đồng hành / ước mình đồng hành qua chặng / đã đạt
  | 'wish-follow'
  | 'wish-step'
  | 'wish-achieved'
  // Ước của người đăng nhập bị GIỮ LẠI (chữ nhạy cảm) -> admin đã duyệt / không treo
  | 'wish-approved'
  | 'wish-declined'
  // Cây của tôi (lib/grove): được mời vào cây / có người vào cây mình / ước mới trong cây
  | 'grove-invite'
  | 'grove-join'
  | 'grove-wish'

export type Notif = {
  uid: string
  type: NotifType
  actor: string | null
  href: string
  title: string
  text?: string
  /** id cố định -> gộp (vd mỗi người ôm 1 bài chỉ 1 thông báo); bỏ trống = id tự sinh */
  key?: string
}

const clip = (s: string, n: number) => {
  const t = s.replace(/\s+/g, ' ').trim()
  return t.length > n ? `${t.slice(0, n - 1).trimEnd()}…` : t
}

export async function notify(db: Firestore, items: Notif[]): Promise<void> {
  if (!items.length) return
  try {
    const batch = db.batch()
    const col = db.collection('notifications')
    for (const n of items.slice(0, 50)) {
      const ref = n.key ? col.doc(n.key.replace(/[^\w-]/g, '_').slice(0, 200)) : col.doc()
      batch.set(ref, {
        uid: n.uid,
        type: n.type,
        actor: n.actor,
        href: n.href,
        title: clip(n.title, 90),
        text: n.text ? clip(n.text, 140) : '',
        read: false,
        createdAt: FieldValue.serverTimestamp(),
      })
    }
    for (const uid of new Set(items.slice(0, 50).map((n) => n.uid)))
      batch.set(db.collection('notifyPing').doc(uid), { at: FieldValue.serverTimestamp() })
    await batch.commit()
  } catch (e) {
    console.warn('[notify] failed', e)
  }
}
