// Server-only: số đếm toàn trang LƯU SẴN trong `meta/counters` (cùng doc với wishNo/postNo/pioneers).
// Đọc = 1 read (1 doc) thay vì 4 count() aggregation. Mọi đường ĐỔI trạng thái điều ước / bài tâm sự
// cộng/trừ bằng FieldValue.increment (wishDelta / postDelta -> writeStats / bumpSiteStats).
// Tự chữa lệch: doc thiếu số hoặc `statsAt` cũ hơn RECOUNT_MS -> đếm lại bằng count() rồi ghi đè.
import 'server-only'
import { FieldValue, type DocumentReference, type Firestore, type SetOptions } from 'firebase-admin/firestore'
import { counterRef } from './wishServer'
import { getAdminDb, isAdminConfigured } from './firebase.admin'
import { SEED_WISHES } from './wishes'
import { PIONEER_LIMIT } from './forum'
import type { SiteStats } from './siteStats'

const RECOUNT_MS = 24 * 60 * 60_000

type Key = 'approved' | 'pending' | 'achieved' | 'posts'
export type StatDelta = Partial<Record<Key, number>>

type WishState = { status?: unknown; progress?: unknown } | null | undefined

function wishVec(w: WishState): Record<'approved' | 'pending' | 'achieved', number> {
  const st = w?.status
  return {
    approved: st === 'approved' ? 1 : 0,
    pending: st === 'pending' ? 1 : 0,
    achieved: st === 'approved' && w?.progress === 'achieved' ? 1 : 0,
  }
}

/** Chênh lệch số đếm khi 1 điều ước đổi từ `before` sang `after` (null = chưa có / không còn). */
export function wishDelta(before: WishState, after: WishState): StatDelta {
  const a = wishVec(before)
  const b = wishVec(after)
  return { approved: b.approved - a.approved, pending: b.pending - a.pending, achieved: b.achieved - a.achieved }
}

/** Chênh lệch số bài tâm sự đang hiện (status 'live'). */
export const postDelta = (before: unknown, after: unknown): StatDelta => ({
  posts: (after === 'live' ? 1 : 0) - (before === 'live' ? 1 : 0),
})

export function sumDelta(...ds: StatDelta[]): StatDelta {
  const out: StatDelta = {}
  for (const d of ds) for (const k of Object.keys(d) as Key[]) out[k] = (out[k] ?? 0) + (d[k] ?? 0)
  return out
}

/** Trường increment để gộp vào một lệnh set(counterRef, …, {merge}) có sẵn; {} nếu không đổi gì. */
export function statFields(d: StatDelta): Record<string, FieldValue> {
  const out: Record<string, FieldValue> = {}
  for (const k of Object.keys(d) as Key[]) if (d[k]) out[k] = FieldValue.increment(d[k]!)
  return out
}

type Writer = { set(ref: DocumentReference, data: Record<string, unknown>, opts: SetOptions): unknown }

/** Ghi chênh lệch trong transaction / batch đang mở (không đổi gì thì không ghi). */
export function writeStats(w: Writer, db: Firestore, d: StatDelta) {
  const f = statFields(d)
  if (Object.keys(f).length) w.set(counterRef(db), f, { merge: true })
}

/** Ghi chênh lệch ngay (đường không có transaction). Lỗi chỉ log: số lệch tự chữa ở lần đếm lại. */
export async function bumpSiteStats(db: Firestore, d: StatDelta) {
  const f = statFields(d)
  if (!Object.keys(f).length) return
  try {
    await counterRef(db).set(f, { merge: true })
  } catch (e) {
    console.warn('[siteStats] bump failed', e)
  }
}

const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, v) : null)

/** Đếm lại từ đầu bằng count() (rẻ: ~1 read / 1000 doc) rồi ghi đè số lưu sẵn. */
export async function recountSiteStats(db: Firestore): Promise<Omit<SiteStats, 'pioneersLeft'>> {
  const wishes = db.collection('wishes')
  const [a, p, done, posts] = await Promise.all([
    wishes.where('status', '==', 'approved').count().get(),
    wishes.where('status', '==', 'pending').count().get(),
    wishes.where('status', '==', 'approved').where('progress', '==', 'achieved').count().get(),
    db.collection('forumPosts').where('status', '==', 'live').count().get(),
  ])
  const data = {
    approved: a.data().count,
    pending: p.data().count,
    achieved: done.data().count,
    posts: posts.data().count,
  }
  await counterRef(db).set({ ...data, statsAt: FieldValue.serverTimestamp() }, { merge: true })
  return data
}

/** Số đếm toàn trang: 1 read (doc meta/counters); thiếu / quá hạn thì đếm lại một lần. */
export async function readSiteStats(db: Firestore): Promise<SiteStats> {
  const c = await counterRef(db).get()
  const pioneers = num(c.get('pioneers')) ?? 0
  const pioneersLeft = Math.max(0, PIONEER_LIMIT - pioneers)
  const at = c.get('statsAt') as { toMillis?: () => number } | undefined
  const stored = {
    approved: num(c.get('approved')),
    pending: num(c.get('pending')),
    achieved: num(c.get('achieved')),
    posts: num(c.get('posts')),
  }
  const fresh = at?.toMillis && Date.now() - at.toMillis() < RECOUNT_MS
  if (fresh && Object.values(stored).every((v) => v !== null))
    return { ...(stored as Omit<SiteStats, 'pioneersLeft'>), pioneersLeft }
  try {
    return { ...(await recountSiteStats(db)), pioneersLeft }
  } catch (e) {
    console.error('[siteStats] recount failed', e)
    return {
      approved: stored.approved ?? 0,
      pending: stored.pending ?? 0,
      achieved: stored.achieved ?? 0,
      posts: stored.posts ?? 0,
      pioneersLeft,
    }
  }
}

// memo trong instance (cùng TTL với CDN) -> nhiều route / nhiều người mở cùng lúc chỉ tốn 1 read
const MEMO_MS = 30_000
let memo: { at: number; data: SiteStats } | null = null

/** Cho các route GET: seed khi chưa cấu hình Firebase; lỗi thì trả số cũ trong memo (hoặc null). */
export async function getSiteStats(): Promise<SiteStats | null> {
  if (!isAdminConfigured)
    return {
      approved: SEED_WISHES.length,
      pending: 0,
      achieved: SEED_WISHES.filter((w) => w.achieved).length,
      posts: 0,
      pioneersLeft: PIONEER_LIMIT,
    }
  if (memo && Date.now() - memo.at < MEMO_MS) return memo.data
  try {
    memo = { at: Date.now(), data: await readSiteStats(getAdminDb()!) }
    return memo.data
  } catch (e) {
    console.error('[siteStats] read failed', e)
    return memo?.data ?? null
  }
}
