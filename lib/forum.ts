// "Gốc Cây Tâm Sự" (/tam-su): diễn đàn bài dài để tâm sự. Client + server dùng chung.
import { containsProfanity, type ValidateOpts, type ValidationResult } from './profanity'
import type { StickerKey } from './stickers'

export const FORUM_NAME = 'Gốc Cây Tâm Sự'
export const FORUM_PATH = '/tam-su'

export type TopicKey = 'tam-su' | 'tinh-yeu' | 'gia-dinh' | 'hoc-tap' | 'cong-viec' | 'ban-be' | 'chuyen-vat'

export const TOPICS: Record<TopicKey, { label: string; color: string }> = {
  'tam-su': { label: 'Tâm sự', color: '#8a6f9e' },
  'tinh-yeu': { label: 'Tình yêu', color: '#d6457a' },
  'gia-dinh': { label: 'Gia đình', color: '#c79a2e' },
  'hoc-tap': { label: 'Học tập', color: '#d6243a' },
  'cong-viec': { label: 'Công việc', color: '#2f7fb8' },
  'ban-be': { label: 'Bạn bè', color: '#2f9bb8' },
  'chuyen-vat': { label: 'Chuyện vặt', color: '#3f9d6b' },
}
export const TOPIC_KEYS = Object.keys(TOPICS) as TopicKey[]
export const isTopicKey = (v: unknown): v is TopicKey => typeof v === 'string' && v in TOPICS

export const TITLE_MIN = 6
export const TITLE_MAX = 120
export const BODY_MIN = 30
export const BODY_MAX = 15000
export const REPLY_MAX = 1500
export const PAGE_SIZE = 15

// Huy hiệu + nhiệm vụ ở lib/badges (re-export cho chỗ cũ)
export { BADGES, PIONEER_LIMIT, isBadgeKey, type BadgeKey } from './badges'
import type { BadgeKey } from './badges'

export type ForumSort = 'new' | 'hot'
export const isForumSort = (v: unknown): v is ForumSort => v === 'new' || v === 'hot'

const clean = (s: string) => s.replace(/\r\n?/g, '\n').replace(/\n{3,}/g, '\n\n').trim()
export const cleanTitle = (s: unknown) => String(s ?? '').replace(/\s+/g, ' ').trim()
export const cleanBody = (s: unknown) => clean(String(s ?? ''))

export function validatePost(title: string, body: string, opts: ValidateOpts = {}): ValidationResult {
  if (title.length < TITLE_MIN) return { ok: false, reason: `Tiêu đề cần ít nhất ${TITLE_MIN} ký tự` }
  if (title.length > TITLE_MAX) return { ok: false, reason: `Tiêu đề tối đa ${TITLE_MAX} ký tự` }
  if (body.length < BODY_MIN) return { ok: false, reason: `Kể thêm chút nữa nhé (ít nhất ${BODY_MIN} ký tự)` }
  if (body.length > BODY_MAX) return { ok: false, reason: `Bài tối đa ${BODY_MAX} ký tự` }
  if (!opts.skipWords && (containsProfanity(title) || containsProfanity(body)))
    return { ok: false, reason: 'Bài có từ ngữ chưa phù hợp, bạn sửa lại giúp nhé' }
  return { ok: true }
}

export function validateReply(text: string, opts: ValidateOpts = {}): ValidationResult {
  if (text.length < 2) return { ok: false, reason: 'Viết thêm chút nữa nhé' }
  if (text.length > REPLY_MAX) return { ok: false, reason: `Tối đa ${REPLY_MAX} ký tự` }
  if (!opts.skipWords && containsProfanity(text)) return { ok: false, reason: 'Có từ ngữ chưa phù hợp, bạn sửa lại giúp nhé' }
  return { ok: true }
}

/** Bài công khai (KHÔNG có uid). `author` null = đăng ẩn danh. */
export type ForumPost = {
  id: string
  no: number
  title: string
  body: string
  topic: string
  author: string | null
  photo: string | null
  replyCount: number
  hugCount: number
  /** huy hiệu của người viết (null nếu ẩn danh / chưa có) */
  badge: BadgeKey | null
  createdAt: number
  lastActivityAt: number
  /** ghim đầu danh sách (admin bật/tắt) */
  pinned: boolean
  /** ảnh đính kèm (tối đa IMG_MAX, WebP do server nén) — danh sách chỉ nhận số lượng `imageCount` */
  images: PostImage[]
  /** số #N của điều ước gắn kèm (người viết chọn từ ước của mình hoặc viết mới) */
  wishNo: number | null
  /** điều ước gắn kèm — chỉ trang chi tiết đọc lại (còn công khai mới trả) */
  wish?: LinkedWish | null
}
export type PostImage = { url: string; w: number; h: number }
/** Tối đa số ảnh mỗi bài (hiện dạng slide ở trang bài). */
export const IMG_MAX = 3
export type LinkedWish = { no: number; text: string; theme: string }
/** Bản rút gọn cho danh sách. */
export type ForumPostSummary = Omit<ForumPost, 'body' | 'images'> & { excerpt: string; imageCount: number }

export type ForumReply = {
  id: string
  text: string
  /** nhãn dán (lib/stickers) */
  sticker: StickerKey | null
  author: string | null
  photo: string | null
  /** chính người viết bài trả lời (hiện nhãn "Chủ bài", kể cả khi ẩn danh) */
  op: boolean
  staff: boolean
  badge: BadgeKey | null
  createdAt: number
  mine: boolean
}

export const postPath = (no: number) => `${FORUM_PATH}/${no}`

/** Bỏ ký hiệu định dạng (**đậm**, *nghiêng*, ==tô sáng==, "> ", "- ") -> chữ thuần cho trích đoạn / meta / Markdown agent. */
export function stripFormat(s: string) {
  return s
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/==(.+?)==/g, '$1')
    .replace(/\*(?!\s)(.+?)\*/g, '$1')
    .replace(/^>\s?/gm, '')
    .replace(/^[-•]\s+/gm, '• ')
}

export function excerpt(body: string, n = 220) {
  const t = stripFormat(body).replace(/\s+/g, ' ').trim()
  return t.length > n ? `${t.slice(0, n - 1).trimEnd()}…` : t
}

// "Phản hồi mới" cho bài của mình: nhớ số phản hồi đã xem mỗi bài ở localStorage (không ghi server).
const SEEN_KEY = 'wish-tree:forum-seen'
export function loadSeen(): Record<string, number> {
  try {
    return JSON.parse(localStorage.getItem(SEEN_KEY) || '{}') as Record<string, number>
  } catch {
    return {}
  }
}
export function markSeen(id: string, count: number) {
  try {
    const s = loadSeen()
    s[id] = count
    localStorage.setItem(SEEN_KEY, JSON.stringify(s))
  } catch {}
}
export const DRAFT_KEY = 'wish-tree:forum-draft'
