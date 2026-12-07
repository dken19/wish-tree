// Số đếm toàn trang (dùng chung server + client). Server lưu sẵn ở `meta/counters` (lib/siteStatsServer),
// client lấy MỘT lần qua /api/stats: trang chủ (số tờ trên cây + số bài ở menu) và /tam-su (suất Người Mở Lời)
// dùng chung một request. Trang server gọi `preloadSiteStats()` -> trình duyệt tải song song với JS.

import { preload } from 'react-dom'

export const SITE_STATS_URL = '/api/stats'

/** Gọi trong Server Component của trang: React chèn <link rel=preload as=fetch> vào <head> -> trình duyệt
 *  tải /api/stats NGAY, song song với JS; fetch() ở client (cùng URL, crossOrigin anonymous) dùng lại kết quả. */
export function preloadSiteStats() {
  preload(SITE_STATS_URL, { as: 'fetch', crossOrigin: 'anonymous' })
}

export type SiteStats = {
  /** điều ước đang treo (approved) */
  approved: number
  /** đang chờ duyệt */
  pending: number
  /** approved + progress 'achieved' (tô vàng trên cây) */
  achieved: number
  /** bài Gốc Cây Tâm Sự đang hiện */
  posts: number
  /** suất huy hiệu Người Mở Lời còn lại */
  pioneersLeft: number
}

const TTL = 30_000
let cache: { at: number; p: Promise<SiteStats | null> } | null = null

const isStats = (j: unknown): j is SiteStats =>
  !!j &&
  typeof j === 'object' &&
  (['approved', 'pending', 'achieved', 'posts', 'pioneersLeft'] as const).every(
    (k) => typeof (j as Record<string, unknown>)[k] === 'number'
  )

/** Mọi component cùng gọi -> chung 1 request (gộp trong TTL); `fresh` bỏ qua cache (poll). */
export function loadSiteStats(fresh = false): Promise<SiteStats | null> {
  if (!fresh && cache && Date.now() - cache.at < TTL) return cache.p
  const p = fetch(SITE_STATS_URL)
    .then((r) => (r.ok ? r.json() : null))
    .then((j) => (isStats(j) ? j : null))
    .catch(() => null)
  cache = { at: Date.now(), p }
  return p
}
