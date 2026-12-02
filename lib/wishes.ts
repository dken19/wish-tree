// Lớp dữ liệu điều ước: kiểu dữ liệu, dữ liệu seed, và tải ước cho cây (/api/wishes/tree).
import type { ThemeKey } from './themes'
import type { ReactionCounts } from './reactions'
import type { WishImage } from './wishMeta'
import type { WishFrameKey } from './wishFrames'
import type { WishSkinKey } from './wishSkins'

export type WishStatus = 'pending' | 'approved' | 'rejected' | 'funny' | 'private'

export type Wish = {
  id: string
  text: string
  theme: ThemeKey
  author?: string
  createdAt: number // epoch ms
  no?: number // số thứ tự #N (cấp lúc gửi, xem lib/wishServer)
  commentCount?: number
  verified?: boolean // người đăng nhập gửi (có uid) -> thẻ lấp lánh
  reactions?: ReactionCounts // số tim / cỏ bốn lá / sao (lib/reactions)
  achieved?: boolean // người viết tự đánh dấu "Đã đạt được" (/tai-khoan)
  image?: WishImage | null // ảnh đính kèm (chỉ người đăng nhập)
  frame?: WishFrameKey | null // khung trang trí do chủ nhân chọn (chỉ người đăng nhập)
  local?: boolean // client tự thêm ngay sau khi gửi (chưa có trong danh sách tải về)
  skin?: WishSkinKey | null // giao diện do chủ nhân chọn (chỉ người đăng nhập) -> thẻ đọc + vé danh sách + trang chi tiết
}

// Số tờ tối đa render cùng lúc (nhẹ cho mobile)
export const MAX_RENDER_DESKTOP = 500
export const MAX_RENDER_MOBILE = 200

// Điều ước mẫu (port mảng WISHES), để cây không trống lúc đầu / khi chưa cấu hình Firebase
export const SEED_WISHES: Wish[] = ([
  { id: 'seed-1', theme: 'thi', text: 'Mong kỳ thi tới con làm trúng tủ, tay không run. Lạy trời cho con qua môn Toán!', author: 'một người học trò', createdAt: 0 },
  { id: 'seed-2', theme: 'diem', text: 'Ước lần này bảng điểm toàn 8 trở lên, để về nhà thấy mẹ cười thật tươi.', createdAt: 0 },
  { id: 'seed-3', theme: 'yeu', text: 'Mong bạn bàn trên một lần quay xuống mượn bút… rồi để quên luôn ở chỗ mình.', createdAt: 0 },
  { id: 'seed-4', theme: 'nha', text: 'Ước cho bố bớt mệt, mẹ bớt lo, cả nhà mình lại cùng ăn cơm tối đông đủ.', createdAt: 0 },
  { id: 'seed-5', theme: 'khoe', text: 'Chỉ mong mùa thi này đừng ốm, ngủ đủ giấc và đầu óc luôn tỉnh táo.', createdAt: 0 },
  { id: 'seed-6', theme: 'mo', text: 'Lớn lên con muốn đi thật xa, nhưng vẫn nhớ đường về lớp học cũ.', createdAt: 0 },
  { id: 'seed-7', theme: 'ban', text: 'Mong nhóm mình mãi không tan, dù sau này mỗi đứa học một trường.', createdAt: 0 },
  { id: 'seed-8', theme: 'tam', text: 'Có hôm mệt lắm, chỉ muốn ai đó nói "cố lên, ổn mà". Mình tự nói với mình vậy.', createdAt: 0 },
  // ĐIỀU ƯỚC MẪU có ảnh + giao diện + khung (kiểu ước của người đăng nhập). Ảnh: ảnh chụp "Laptop and coffee on a desk" (Wikimedia
  // Commons, CC0 — không cần ghi nguồn, không có người), nén WebP như server. Bản Firestore thật: `npm run seed:mau` (scripts/seed-sample.mjs).
  {
    id: 'seed-9',
    theme: 'tam',
    text: 'Đi làm về muộn, người mệt rã rời, có hôm chỉ muốn buông hết. Nhưng mình ước mai thức dậy vẫn đủ sức cố thêm một chút. Chậm cũng được, miễn là không dừng lại.',
    author: 'Xuân Phong',
    verified: true,
    skin: 'trang-dem',
    frame: 'may',
    image: { url: '/samples/xuan-phong-lam-viec.webp', w: 1280, h: 851 },
    createdAt: 0,
  },
] as Wish[]).map((w, i) => ({
  ...w,
  no: i + 1,
  // Chỉ bản dev: cho vài tờ mẫu dạng "người đăng nhập" để xem hiệu ứng lấp lánh (prod: luôn false)
  ...(process.env.NODE_ENV !== 'production' && i % 3 === 0
    ? { verified: true, author: w.author ?? 'Người thử nghiệm' }
    : {}),
  // ...và 1 tờ "Đã đạt được" để xem dấu mộc
  ...(process.env.NODE_ENV !== 'production' && i === 3 ? { achieved: true } : {}),
}))

// Ước mình vừa gửi (đã hiện ngay): nhớ ~10 phút ở localStorage để tải lại trang vẫn thấy,
// dù /api/wishes/tree còn cache CDN 60s chưa có nó.
const RECENT_KEY = 'wt:recentWishes'
const RECENT_MS = 10 * 60_000

function readRecent(): Wish[] {
  try {
    const arr = JSON.parse(localStorage.getItem(RECENT_KEY) ?? '[]') as Wish[]
    return Array.isArray(arr) ? arr.filter((w) => Date.now() - w.createdAt < RECENT_MS) : []
  } catch {
    return []
  }
}

/** Ghi nhớ ước vừa gửi (đã duyệt) để gộp vào lần tải sau. */
export function rememberRecentWish(w: Wish) {
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify([w, ...readRecent()].slice(0, 10)))
  } catch {
    /* hết chỗ / chế độ riêng tư -> bỏ qua */
  }
}

type ApiWish = Omit<Wish, 'author' | 'no' | 'theme'> & { author?: string | null; no?: number | null; theme: string }

/**
 * Tải điều ước đã duyệt cho cây (KHÔNG realtime): GET /api/wishes/tree theo TRANG (50 ước/trang,
 * cache CDN 60s). Gọi `onList` sau MỖI trang (cây có giấy ngay từ trang đầu), rồi tải trang kế
 * khi trình duyệt rảnh — chỉ tới khi đủ sức chứa của cây (mobile 200 / desktop 500) hoặc hết ước.
 * Không cần Firestore SDK ở client. Lỗi trang đầu -> seed. Gộp thêm ước mình vừa gửi (localStorage).
 * Trả hàm huỷ.
 */
export function loadTreeWishes(onList: (wishes: Wish[]) => void): () => void {
  let cancelled = false
  const max =
    matchMedia('(pointer:coarse)').matches || window.innerWidth < 760 ? MAX_RENDER_MOBILE : MAX_RENDER_DESKTOP
  const idle = (fn: () => void) =>
    'requestIdleCallback' in window ? requestIdleCallback(fn, { timeout: 3000 }) : setTimeout(fn, 500)

  async function page(before: number | null, acc: Wish[]) {
    let j: { items: ApiWish[]; next: number | null }
    try {
      const r = await fetch(`/api/wishes/tree${before ? `?before=${before}` : ''}`)
      if (!r.ok) throw new Error(String(r.status))
      j = await r.json()
    } catch (e) {
      console.error('loadTreeWishes lỗi', e)
      if (!acc.length && !cancelled) onList(SEED_WISHES)
      return
    }
    if (cancelled) return
    const list = acc.concat(
      j.items.map((w) => ({ ...w, theme: w.theme as ThemeKey, author: w.author ?? undefined, no: w.no ?? undefined }))
    )
    const have = new Set(list.map((w) => w.id))
    onList([...readRecent().filter((w) => !have.has(w.id)), ...list].slice(0, max))
    if (j.next && list.length < max) idle(() => !cancelled && page(j.next, list))
  }
  page(null, [])
  return () => {
    cancelled = true
  }
}
