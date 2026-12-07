// CÂY CỦA TÔI (client + server): cây ước RIÊNG cho một nhóm (lớp, gia đình, hội bạn, công ty…) — kiểu nhóm kín.
// Mọi thứ cần đăng nhập; CHỈ thành viên xem được điều ước trong cây. Vào nhóm bằng: link mời (có mã, bấm là vào),
// hoặc được mời qua EMAIL / MÃ NGƯỜI DÙNG (8 ký tự, xem lib/groveServer userCode) -> lời mời, phải bấm Nhận.
// Firestore (chỉ Admin SDK, client không có rule):
//   groves/{gid}                 { name, desc, ownerUid, ownerName, inviteCode, memberUids[], memberCount, wishCount,
//                                  status 'live'|'deleted', createdAt, lastWishAt }
//   groves/{gid}/members/{uid}   { name, photo, role 'owner'|'member', joinedAt }
//   groves/{gid}/wishes/{wid}    { text, theme, uid, author, photo, hearts, createdAt }
//   groves/{gid}/wishes/{wid}/hearts/{uid} { at }
//   groveInvites/{iid}           { groveId, groveName, toUid|null, toEmail|null, fromUid, fromName, status, createdAt }
//   userCodes/{code} { uid }  ·  profiles/{uid} { code }

export const GROVE_PATH = '/cay-cua-toi'
export const grovePath = (id: string) => `${GROVE_PATH}/${id}`
export const groveInviteUrl = (origin: string, id: string, code: string) => `${origin}${grovePath(id)}?moi=${code}`

export const GROVE_LIMITS = {
  nameMin: 3,
  nameMax: 50,
  descMax: 200,
  /** thành viên tối đa / cây (memberUids là mảng trên doc -> giữ nhỏ) */
  members: 200,
  /** số cây một người được TẠO (đang còn) */
  owned: 10,
  /** điều ước hiện trong 1 lần tải trang cây */
  wishesShown: 120,
}

export type GroveRole = 'owner' | 'member'

export type GroveSummary = {
  id: string
  name: string
  desc: string
  ownerName: string
  memberCount: number
  wishCount: number
  role: GroveRole
  lastWishAt: number
  createdAt: number
}

export type GroveMember = { uid: string; name: string; photo: string | null; role: GroveRole; joinedAt: number; me: boolean }

export type GroveWish = {
  id: string
  text: string
  theme: string
  author: string
  photo: string | null
  hearts: number
  hearted: boolean
  mine: boolean
  createdAt: number
}

export type GroveInvite = { id: string; groveId: string; groveName: string; fromName: string; createdAt: number }

/** Trang cây cho THÀNH VIÊN. inviteCode chỉ trả cho thành viên (để chép link mời). */
export type GroveDetail = {
  id: string
  name: string
  desc: string
  ownerName: string
  memberCount: number
  wishCount: number
  role: GroveRole
  inviteCode: string
  members: GroveMember[]
  wishes: GroveWish[]
  createdAt: number
}

/** Người ngoài mở link mời: chỉ thấy tên cây + số người, KHÔNG thấy điều ước. */
export type GrovePreview = { id: string; name: string; desc: string; ownerName: string; memberCount: number }

export function validateGroveName(v: unknown): { ok: true; name: string } | { ok: false; reason: string } {
  const name = typeof v === 'string' ? v.replace(/\s+/g, ' ').trim() : ''
  if (name.length < GROVE_LIMITS.nameMin) return { ok: false, reason: `Tên cây cần ít nhất ${GROVE_LIMITS.nameMin} ký tự` }
  if (name.length > GROVE_LIMITS.nameMax) return { ok: false, reason: `Tên cây tối đa ${GROVE_LIMITS.nameMax} ký tự` }
  return { ok: true, name }
}

export const cleanDesc = (v: unknown) =>
  typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, GROVE_LIMITS.descMax) : ''

/** Mã người dùng: 8 ký tự, bảng chữ không dễ nhầm (bỏ 0/O, 1/I/L). Hiển thị dạng XXXX-XXXX. */
export const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
export const normalizeUserCode = (v: string) => v.toUpperCase().replace(/[^A-Z0-9]/g, '')
export const isUserCode = (v: string) => v.length === 8 && [...v].every((c) => CODE_ALPHABET.includes(c))
export const formatUserCode = (c: string) => (c.length === 8 ? `${c.slice(0, 4)}-${c.slice(4)}` : c)

export const isEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) && v.length <= 254
export const cleanId = (s: unknown): s is string => typeof s === 'string' && !!s && !s.includes('/') && s.length < 64
