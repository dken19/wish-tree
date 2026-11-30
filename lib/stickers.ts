// Bộ NHÃN DÁN riêng của Cây Ước Nguyện cho bình luận điều ước + hồi âm Gốc Cây Tâm Sự.
// Lưu `sticker: <key>` trên doc (KHÔNG lưu ảnh/URL) -> server chỉ nhận key trong danh sách này.
// Vẽ bằng ReactionIcon/Icon + chữ thư pháp (components/ui/Sticker.tsx), không dùng ảnh ngoài.

export type StickerKey = 'om' | 'co-len' | 'thuong' | 'hieu-ma' | 'uoc-thanh' | 'nghi-ngoi' | 'tu-hao' | 'hihi'

export type StickerArt =
  | { kind: 'rx'; rx: 'heart' | 'clover' | 'star' }
  | { kind: 'icon'; icon: 'lantern' | 'moon' | 'sparkle' | 'smile' }

export const STICKERS: Record<StickerKey, { label: string; color: string; art: StickerArt }> = {
  om: { label: 'Ôm cái nào', color: '#d6243a', art: { kind: 'rx', rx: 'heart' } },
  'co-len': { label: 'Cố lên nha', color: '#e0a21b', art: { kind: 'rx', rx: 'star' } },
  thuong: { label: 'Thương ghê', color: '#d6457a', art: { kind: 'rx', rx: 'heart' } },
  'hieu-ma': { label: 'Mình hiểu mà', color: '#3f9d6b', art: { kind: 'rx', rx: 'clover' } },
  'uoc-thanh': { label: 'Mong ước thành', color: '#c8102e', art: { kind: 'icon', icon: 'lantern' } },
  'nghi-ngoi': { label: 'Nghỉ chút đi', color: '#4f5fa8', art: { kind: 'icon', icon: 'moon' } },
  'tu-hao': { label: 'Tự hào về bạn', color: '#c79a2e', art: { kind: 'icon', icon: 'sparkle' } },
  hihi: { label: 'Hihi', color: '#2f9bb8', art: { kind: 'icon', icon: 'smile' } },
}
export const STICKER_KEYS = Object.keys(STICKERS) as StickerKey[]
export const isStickerKey = (v: unknown): v is StickerKey => typeof v === 'string' && v in STICKERS

/** Biểu cảm chèn nhanh vào chữ bình luận (là NỘI DUNG người dùng gõ, không phải icon giao diện). */
export const QUICK_EMOJI = ['🤗', '❤️', '🥺', '😭', '😂', '😊', '💪', '🙏', '🌸', '✨', '🍀', '🎉']
