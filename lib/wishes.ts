// Lớp dữ liệu điều ước: kiểu dữ liệu + dữ liệu seed. Cây 3D KHÔNG tải nội dung ước (chỉ số đếm, /api/wishes/stats).
import type { ThemeKey } from './themes'
import type { ReactionCounts } from './reactions'
import type { WishImage } from './wishMeta'
import type { WishFrameKey } from './wishFrames'
import type { WishSkinKey } from './wishSkins'
import type { JourneyStep } from './journey'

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
  skin?: WishSkinKey | null // giao diện do chủ nhân chọn (chỉ người đăng nhập) -> thẻ đọc + vé danh sách + trang chi tiết
  steps?: JourneyStep[] // hành trình (lib/journey) — chỉ người đăng nhập
  followCount?: number // số người đồng hành
}

// Số tờ tối đa treo trên cây cùng lúc (nhẹ cho mobile) — WishPapers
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
  // ...và HÀNH TRÌNH mẫu (lib/journey): #4 đã đi hết chặng, #9 đang đi giữa chừng
  ...(process.env.NODE_ENV !== 'production' && i === 3
    ? {
        followCount: 3,
        steps: [
          { t: 'Nói chuyện thật lòng với bố mẹ', done: true, at: 1 },
          { t: 'Cả nhà thống nhất giờ ăn tối', done: true, at: 1 },
          { t: 'Một tuần ăn cơm đủ mặt', done: true, at: 1 },
        ],
      }
    : {}),
  ...(process.env.NODE_ENV !== 'production' && i === 8
    ? {
        followCount: 12,
        steps: [
          { t: 'Ngủ trước 12 giờ đêm', done: true, at: 1 },
          { t: 'Đi bộ 20 phút sau giờ làm', done: true, at: 1 },
          { t: 'Xin nghỉ một ngày đi biển', done: false, at: 0 },
          { t: 'Đổi sang việc ít tăng ca hơn', done: false, at: 0 },
        ],
      }
    : {}),
}))
