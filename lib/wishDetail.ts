// Server-only: đọc 1 điều ước ĐÃ ĐĂNG theo số #N cho trang chi tiết /dieu-uoc/[no] + ảnh chia sẻ OG.
import 'server-only'
import { cache } from 'react'
import { Timestamp, type QuerySnapshot, type QueryDocumentSnapshot } from 'firebase-admin/firestore'
import { revalidatePath } from 'next/cache'
import { getAdminDb, isAdminConfigured } from './firebase.admin'
import { SEED_WISHES } from './wishes'
import { publicWish, type PublicWish } from './wishServer'
import { isShareKey, privateWishPath } from './wishMeta'

/** "888" -> 888; số không hợp lệ -> null. */
export function parseWishNo(raw: string): number | null {
  if (!/^\d{1,9}$/.test(raw)) return null
  const n = Number(raw)
  return n > 0 ? n : null
}

/**
 * Điều ước #no nếu đang approved (bị gỡ/chờ duyệt/báo cáo -> null => 404).
 * `cache` gộp các lần gọi trong CÙNG 1 request (generateMetadata + page).
 */
export const getWishByNo = cache(async (no: number): Promise<PublicWish | null> => {
  if (!isAdminConfigured) {
    const w = SEED_WISHES.find((x) => x.no === no)
    if (!w) return null
    return {
      id: w.id,
      no: w.no ?? no,
      text: w.text,
      theme: w.theme,
      author: w.author ?? null,
      createdAt: w.createdAt,
      commentCount: 0,
      verified: !!w.verified,
      achieved: !!w.achieved,
      skin: w.skin ?? null,
      reactions: {},
      image: w.image ?? null,
      frame: w.frame ?? null,
      steps: w.steps ?? [],
      followCount: w.followCount ?? 0,
      storyNo: null,
    }
  }
  const snap = await getAdminDb()!.collection('wishes').where('no', '==', no).limit(3).get()
  const d = snap.docs.find((x) => x.get('status') === 'approved')
  return d ? publicWish(d) : null
})

/**
 * Điều ước RIÊNG TƯ theo link bí mật /dieu-uoc/rieng/<key>.
 * CHỈ trả khi status === 'private' đúng nghĩa (đã đăng, chủ chọn riêng tư) và không bị báo cáo tạm ẩn.
 * Chờ duyệt / bị gỡ / xàm xí / flagged -> null => 404, dù có đúng key. Ước đã chuyển về công khai
 * -> trả { publicNo } để trang chuyển hướng sang /dieu-uoc/<no>.
 */
export const getWishByKey = cache(
  async (key: string): Promise<{ wish: PublicWish } | { publicNo: number } | null> => {
    if (!isShareKey(key) || !isAdminConfigured) return null
    const snap = await getAdminDb()!.collection('wishes').where('shareKey', '==', key).limit(2).get()
    if (snap.size !== 1) return null
    const d = snap.docs[0]
    if (d.get('flagged')) return null
    const st = d.get('status')
    if (st === 'private') return { wish: publicWish(d) }
    if (st === 'approved' && typeof d.get('no') === 'number') return { publicNo: d.get('no') }
    return null
  }
)

export function revalidatePrivatePage(key: unknown) {
  if (!isShareKey(key)) return
  try {
    const p = privateWishPath(key)
    revalidatePath(p)
    revalidatePath(`${p}/opengraph-image`)
    revalidatePath(`${p}/twitter-image`)
  } catch (e) {
    console.warn('[revalidatePrivatePage]', e)
  }
}

/** Trang chi tiết là ISR -> gọi sau khi đổi nội dung/trạng thái/skin để trang + ảnh OG làm mới ngay. */
/** `shareKey` (tuỳ chọn): làm mới luôn link riêng tư của ước đó. */
export function revalidateWishPage(no: unknown, shareKey?: unknown) {
  revalidatePrivatePage(shareKey)
  if (typeof no !== 'number' || !(no > 0)) return
  try {
    revalidatePath(`/dieu-uoc/${no}`)
    revalidatePath(`/dieu-uoc/${no}/opengraph-image`)
    revalidatePath(`/dieu-uoc/${no}/twitter-image`)
  } catch (e) {
    console.warn('[revalidateWishPage]', e)
  }
}

/** Điều ước rút gọn cho khối "Đọc tiếp" ở trang chi tiết. */
export type WishLite = { no: number; text: string; theme: string; verified: boolean; achieved: boolean }
export type WishMore = { older: WishLite | null; newer: WishLite | null; related: WishLite[] }

const lite = (w: PublicWish): WishLite | null =>
  typeof w.no === 'number'
    ? { no: w.no, text: w.text.length > 160 ? `${w.text.slice(0, 159).trimEnd()}…` : w.text, theme: w.theme, verified: w.verified, achieved: w.achieved }
    : null

/**
 * Khối "Đọc tiếp" (giữ người đọc ở lại): ước LIỀN TRƯỚC / LIỀN SAU theo giờ gửi + vài ước CÙNG CHỦ ĐỀ
 * gửi gần đó. Chạy lúc dựng ISR (5 phút/lần) -> ~4 truy vấn nhỏ (≤ ~15 lượt đọc), chỉ dùng index sẵn có
 * (status,createdAt) + (status,theme,createdAt). Lỗi -> rỗng (trang vẫn hiện).
 */
export const getWishMore = cache(async (w: PublicWish): Promise<WishMore> => {
  const empty: WishMore = { older: null, newer: null, related: [] }
  if (!isAdminConfigured) {
    const seeds = SEED_WISHES.filter((x) => x.no && x.no !== w.no)
    const toLite = (x: (typeof SEED_WISHES)[number]): WishLite => ({ no: x.no!, text: x.text, theme: x.theme, verified: !!x.verified, achieved: !!x.achieved })
    const older = SEED_WISHES.find((x) => x.no === (w.no ?? 0) - 1)
    const newer = SEED_WISHES.find((x) => x.no === (w.no ?? 0) + 1)
    return {
      older: older ? toLite(older) : null,
      newer: newer ? toLite(newer) : null,
      related: seeds.filter((x) => x.no !== older?.no && x.no !== newer?.no).slice(0, 4).map(toLite),
    }
  }
  try {
    const col = getAdminDb()!.collection('wishes').where('status', '==', 'approved')
    const at = Timestamp.fromMillis(w.createdAt)
    const pick = (docs: QueryDocumentSnapshot[]) =>
      docs.filter((d) => d.id !== w.id).map((d) => lite(publicWish(d))).filter((x): x is WishLite => !!x)
    // mỗi truy vấn tự bắt lỗi: 1 cái hỏng (vd thiếu index) không được làm mất cả khối "Đọc tiếp"
    // (đã xảy ra trên prod: cả khối biến mất vì Promise.all hỏng theo 1 truy vấn)
    const safe = (name: string, q: Promise<QuerySnapshot>) =>
      q.then((s) => s.docs).catch((e) => {
        console.error(`[getWishMore] ${name}`, e)
        return [] as QueryDocumentSnapshot[]
      })
    const [olderDocs, newerDocs, nearDocs] = await Promise.all([
      safe('older', col.where('createdAt', '<', at).orderBy('createdAt', 'desc').limit(2).get()),
      // limitToLast trên thứ tự giảm dần = những tờ NGAY SAU mốc này. SDK đảo thành thứ tự TĂNG dần khi gửi
      // -> cần index (status ASC, createdAt ASC) trong firestore.indexes.json
      safe('newer', col.where('createdAt', '>', at).orderBy('createdAt', 'desc').limitToLast(2).get()),
      safe('related', col.where('theme', '==', w.theme).where('createdAt', '<', at).orderBy('createdAt', 'desc').limit(6).get()),
    ])
    const older = pick(olderDocs)[0] ?? null
    const newerList = pick(newerDocs)
    const newer = newerList[newerList.length - 1] ?? null
    const skip = new Set([w.no, older?.no, newer?.no])
    let related = pick(nearDocs).filter((x) => !skip.has(x.no))
    if (related.length < 4) {
      // ước đầu tiên của chủ đề: lấy thêm các tờ mới nhất cùng chủ đề
      const fill = await safe('fill', col.where('theme', '==', w.theme).orderBy('createdAt', 'desc').limit(8).get())
      for (const x of pick(fill)) if (!skip.has(x.no) && !related.some((r) => r.no === x.no)) related.push(x)
    }
    related = related.slice(0, 4)
    return { older, newer, related }
  } catch (e) {
    console.error('[getWishMore]', e)
    return empty
  }
})
