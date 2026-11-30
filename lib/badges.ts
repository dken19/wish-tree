// HUY HIỆU + NHIỆM VỤ (client + server).
// Lưu ở `badges/{uid}`: { 'mo-loi'?: ts, pioneerNo?, stats: { comments, replies, reactions, hugs, posts, wishes } }.
// Huy hiệu nhiệm vụ SUY RA từ stats (không lưu riêng); riêng "Người Mở Lời" giới hạn suất nên lưu cờ.
// Huy hiệu hiện cạnh tên = huy hiệu "cao" nhất (thứ tự BADGE_ORDER), chép lên bài/hồi âm/bình luận lúc GHI.

export type BadgeStats = {
  comments: number // bình luận điều ước
  replies: number // hồi âm bài Trải lòng
  reactions: number // thả cảm xúc điều ước (mỗi điều ước tính 1 lần)
  hugs: number // ôm bài Trải lòng (mỗi bài tính 1 lần)
  posts: number // viết bài Trải lòng
  wishes: number // treo điều ước khi đã đăng nhập
}
export type StatKey = keyof BadgeStats

export const PIONEER_LIMIT = 50

type Quest = { label: string; hint: string; quest: string; goal: number; stats: StatKey[] } | { label: string; hint: string; quest: string; goal: 0; stats: [] }

export const BADGES = {
  'mo-loi': {
    label: 'Người Mở Lời',
    hint: 'Một trong 50 người đầu tiên trải lòng ở Gốc Cây Tâm Sự',
    quest: `Là một trong ${PIONEER_LIMIT} người đầu tiên viết bài ở Trải lòng`,
    goal: 0,
    stats: [],
  },
  'tri-ky': {
    label: 'Tri Kỷ',
    hint: 'Đã lắng nghe và hồi âm nhiều câu chuyện',
    quest: 'Hồi âm 10 bài trải lòng',
    goal: 10,
    stats: ['replies'],
  },
  'ke-chuyen': {
    label: 'Người Kể Chuyện',
    hint: 'Đã kể nhiều câu chuyện ở Trải lòng',
    quest: 'Viết 5 bài ở Trải lòng',
    goal: 5,
    stats: ['posts'],
  },
  'loi-chuc': {
    label: 'Người Gửi Lời Chúc',
    hint: 'Đã gửi lời chúc dưới nhiều điều ước',
    quest: 'Bình luận 10 điều ước',
    goal: 10,
    stats: ['comments'],
  },
  'trao-thuong': {
    label: 'Trao Yêu Thương',
    hint: 'Đã thả nhiều cảm xúc và cái ôm',
    quest: 'Thả cảm xúc hoặc ôm 30 lần (điều ước hay bài viết khác nhau)',
    goal: 30,
    stats: ['reactions', 'hugs'],
  },
  'gieo-uoc': {
    label: 'Người Gieo Ước',
    hint: 'Đã treo nhiều điều ước lên cây',
    quest: 'Treo 5 điều ước khi đã đăng nhập',
    goal: 5,
    stats: ['wishes'],
  },
} as const satisfies Record<string, Quest>

export type BadgeKey = keyof typeof BADGES
export const BADGE_ORDER = Object.keys(BADGES) as BadgeKey[]
export const isBadgeKey = (v: unknown): v is BadgeKey => typeof v === 'string' && v in BADGES

export function readStats(v: unknown): BadgeStats {
  const o = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>
  const n = (k: StatKey) => (typeof o[k] === 'number' && (o[k] as number) > 0 ? Math.floor(o[k] as number) : 0)
  return { comments: n('comments'), replies: n('replies'), reactions: n('reactions'), hugs: n('hugs'), posts: n('posts'), wishes: n('wishes') }
}

/** Tiến độ 1 nhiệm vụ (Người Mở Lời: 0/1 theo cờ). */
export function questProgress(k: BadgeKey, stats: BadgeStats, pioneer: boolean) {
  const b = BADGES[k]
  if (k === 'mo-loi') return { have: pioneer ? 1 : 0, goal: 1, done: pioneer }
  const have = (b.stats as readonly StatKey[]).reduce((s, x) => s + stats[x], 0)
  return { have: Math.min(have, b.goal), goal: b.goal, done: have >= b.goal }
}

export function earnedBadges(stats: BadgeStats, pioneer: boolean): BadgeKey[] {
  return BADGE_ORDER.filter((k) => questProgress(k, stats, pioneer).done)
}

/** Huy hiệu hiện cạnh tên: cái đầu tiên đã mở theo BADGE_ORDER. */
export const bestBadge = (stats: BadgeStats, pioneer: boolean): BadgeKey | null =>
  earnedBadges(stats, pioneer)[0] ?? null
