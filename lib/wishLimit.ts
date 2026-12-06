// Server-only: luật chống spam điều ước THEO NGƯỜI (uid, hoặc IP băm nếu ẩn danh), lưu ở Firestore
// `wishLimits/{key}` nên bền qua mọi instance (khác `rateLimit` in-memory chỉ chặn trong 1 instance).
// Kiểm + ghi trong CÙNG transaction cấp số #N -> bắn nhiều request song song cũng không lọt.
import 'server-only'
import { createHash } from 'node:crypto'
import type { Firestore, Transaction } from 'firebase-admin/firestore'
import { foldVi } from './wishMeta'

const MIN = 60_000
const HOUR = 60 * MIN
const DAY = 24 * HOUR

export const WISH_LIMITS = {
  gapMs: 60_000, // cách nhau ≥ 1 phút
  perHour: 4,
  perDay: 12,
  /** ước "ngắn" (< shortLen ký tự) — kiểu spam hay gặp nhất — chỉ được shortPerDay tờ / 24h */
  shortLen: 25,
  shortPerDay: 3,
  /** không trùng (sau khi bỏ dấu/ký hiệu) với N ước gần nhất */
  recentKeep: 8,
} as const

export class WishLimitError extends Error {}

export const wishLimitKey = (uid: string | null, ip: string) =>
  uid ? `u_${uid}` : `ip_${createHash('sha256').update(ip).digest('hex').slice(0, 32)}`

/** Chuẩn hoá để so trùng: bỏ dấu, chữ thường, chỉ giữ chữ/số, gộp ký tự lặp. */
const fingerprint = (text: string) =>
  foldVi(text).replace(/[^a-z0-9]+/g, '').replace(/(.)\1+/g, '$1')

type LimitDoc = { times?: number[]; shortTimes?: number[]; recent?: string[] }

/** Đọc + kiểm (ném WishLimitError kèm lời nhắn) rồi trả hàm ghi — gọi hàm ghi SAU mọi t.get(). */
export async function checkWishLimit(db: Firestore, t: Transaction, key: string, text: string) {
  const ref = db.collection('wishLimits').doc(key)
  const snap = await t.get(ref)
  const d = (snap.data() ?? {}) as LimitDoc
  const now = Date.now()
  const times = (d.times ?? []).filter((x) => now - x < DAY)
  const shortTimes = (d.shortTimes ?? []).filter((x) => now - x < DAY)
  const recent = d.recent ?? []
  const fp = fingerprint(text)
  const isShort = text.trim().length < WISH_LIMITS.shortLen
  const L = WISH_LIMITS

  const last = times.length ? Math.max(...times) : 0
  if (now - last < L.gapMs)
    throw new WishLimitError('Từ từ thôi nào, đợi khoảng 1 phút rồi gửi điều ước tiếp nhé.')
  if (recent.includes(fp)) throw new WishLimitError('Điều ước này bạn đã gửi rồi, cây nhớ mà.')
  if (times.filter((x) => now - x < HOUR).length >= L.perHour)
    throw new WishLimitError('Một giờ cây chỉ nhận vài điều ước của mỗi người thôi, lát quay lại nhé.')
  if (times.length >= L.perDay)
    throw new WishLimitError('Hôm nay bạn đã gửi đủ điều ước rồi, mai gửi tiếp nhé.')
  if (isShort && shortTimes.length >= L.shortPerDay)
    throw new WishLimitError('Hôm nay bạn gửi nhiều ước ngắn quá rồi — viết dài hơn một chút, kể rõ điều mình mong nhé.')

  return () =>
    t.set(ref, {
      times: [...times, now],
      shortTimes: isShort ? [...shortTimes, now] : shortTimes,
      recent: [fp, ...recent].slice(0, L.recentKeep),
      updatedAt: now,
    })
}
