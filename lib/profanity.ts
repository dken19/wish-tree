// Lọc từ thô tục (vi + en). Dùng cả ở client (phản hồi tức thì) lẫn server.
//
// Nguyên tắc: ƯU TIÊN KHÔNG CHẶN NHẦM (false positive tệ hơn, vì còn hàng chờ
// duyệt tay làm lớp chặn thứ hai). Vì thế:
//  - GIỮ DẤU khi so khớp -> "lồn" ≠ "lớn", "buồi" ≠ "buổi", "ngu" ≠ "ngủ".
//  - Từ đơn: khớp theo TỪ NGUYÊN VẸN (token), không khớp chuỗi con -> tránh
//    "cc" lọt vào "uốc cả", "vl" lọt vào "về làng"...
//  - Cụm có khoảng trắng: khớp chuỗi con trên văn bản đã chuẩn hóa.

// Cụm tục (chứa khoảng trắng)
const BAD_PHRASES = [
  'óc chó',
  'con chó',
  'thằng chó',
  'mẹ mày',
  'má mày',
  'súc vật',
  'con đĩ',
  'đồ chó',
]

// Từ tục đơn (giữ dấu). Chỉ khớp khi là TỪ riêng.
const BAD_TOKENS = new Set([
  // tiếng Việt
  'lồn',
  'buồi',
  'cặc',
  'cặk',
  'đụ',
  'địt',
  'đĩ',
  'cứt',
  'đéo',
  'đần',
  // viết tắt phổ biến
  'đm',
  'dm',
  'đmm',
  'dmm',
  'vl',
  'vcl',
  'vkl',
  'cc',
  'cmm',
  'cdm',
  'clm',
  'clmm',
  'đcm',
  'dcm',
  // tiếng Anh
  'fuck',
  'fuck.',
  'fucking',
  'fucker',
  'motherfucker',
  'shit',
  'bullshit',
  'bitch',
  'asshole',
  'dick',
  'pussy',
  'cunt',
  'bastard',
  'slut',
  'whore',
  'nigger',
  'faggot',
])

function normalize(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFC')
    // gộp ký tự lặp 3+ lần thành 1: "địtttt" -> "địt", "fuuuck" -> "fuck"
    // (tiếng Việt hầu như không có ký tự lặp 3+ nên không hại từ thường)
    .replace(/(.)\1{2,}/gu, '$1')
    .trim()
}

function tokenize(s: string): string[] {
  // tách theo khoảng trắng & dấu câu, giữ chữ (kể cả tiếng Việt có dấu) và số
  return s.split(/[\s.,!?;:()"'`~/\\\-_*+=[\]{}<>|@#$%^&]+/u).filter(Boolean)
}

export function containsProfanity(text: string): boolean {
  const t = normalize(text)
  if (BAD_PHRASES.some((p) => t.includes(p))) return true
  const tokens = tokenize(t)
  // bỏ dấu câu dính ở mép token (vd "fuck!" -> "fuck") rồi so khớp nguyên vẹn
  return tokens.some((tok) => {
    const clean = tok.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '')
    return BAD_TOKENS.has(tok) || BAD_TOKENS.has(clean)
  })
}

export const MAX_WISH_LEN = 160
/** Tối thiểu 30 ký tự / 6 chữ (12/2026): chặn ước cụt kiểu "cực kì giàu", "đỗ nv 1", "have a bf". */
export const MIN_WISH_LEN = 30
/** Số chữ (từ có chữ cái) tối thiểu. */
export const MIN_WISH_WORDS = 6

export type ValidationResult = { ok: true } | { ok: false; reason: string }
/** `skipWords`: bỏ qua lọc từ — server đặt cho ADMIN (viewer.admin); client đặt luôn vì chỉ server biết ai là admin. */
export type ValidateOpts = { skipWords?: boolean }

export function validateWish(text: string, opts: ValidateOpts = {}): ValidationResult {
  const t = text.trim()
  if (t.length < MIN_WISH_LEN)
    return { ok: false, reason: `Điều ước cần ít nhất ${MIN_WISH_LEN} ký tự — kể rõ hơn điều mình mong nhé.` }
  if (t.length > MAX_WISH_LEN)
    return { ok: false, reason: `Tối đa ${MAX_WISH_LEN} ký tự` }
  const words = t.split(/\s+/u).filter((w) => /\p{L}/u.test(w))
  if (words.length < MIN_WISH_WORDS)
    return { ok: false, reason: `Điều ước cần ít nhất ${MIN_WISH_WORDS} chữ — kể rõ hơn điều mình mong nhé.` }
  if (looksLikeGibberish(t))
    return { ok: false, reason: 'Điều ước có vẻ chưa thành câu, viết lại giúp cây nhé.' }
  if (!opts.skipWords && containsProfanity(t))
    return { ok: false, reason: 'Điều ước chứa từ ngữ chưa phù hợp.' }
  return { ok: true }
}

/**
 * Chuỗi gõ bừa: ít chữ cái (toàn số/ký hiệu), 1 ký tự chiếm quá nửa ("aaaa aaaa"),
 * hoặc 1 từ lặp lại chiếm ≥60% số từ ("ước ước ước ước").
 */
function looksLikeGibberish(t: string): boolean {
  const chars = [...t.toLowerCase().replace(/\s+/gu, '')]
  if (!chars.length) return true
  const letters = chars.filter((c) => /\p{L}/u.test(c)).length
  if (letters / chars.length < 0.5) return true
  const freq = new Map<string, number>()
  for (const c of chars) freq.set(c, (freq.get(c) ?? 0) + 1)
  if (Math.max(...freq.values()) / chars.length > 0.5) return true
  const words = t.toLowerCase().split(/\s+/u).filter(Boolean)
  if (words.length >= 3) {
    const wf = new Map<string, number>()
    for (const w of words) wf.set(w, (wf.get(w) ?? 0) + 1)
    if (Math.max(...wf.values()) / words.length >= 0.6) return true
  }
  return false
}

export const MAX_COMMENT_LEN = 300

export function validateComment(text: string, opts: ValidateOpts = {}): ValidationResult {
  const t = text.trim()
  if (t.length < 1) return { ok: false, reason: 'Bình luận đang trống' }
  if (t.length > MAX_COMMENT_LEN)
    return { ok: false, reason: `Tối đa ${MAX_COMMENT_LEN} ký tự` }
  if (!opts.skipWords && containsProfanity(t))
    return { ok: false, reason: 'Bình luận chứa từ ngữ chưa phù hợp.' }
  return { ok: true }
}

/**
 * Ước có từ "nhạy cảm" (cái chết, tai nạn, ghét, tự hại, tình dục…) -> KHÔNG tự đăng cho người đăng nhập,
 * mà vào hàng chờ duyệt tay. Không chặn hẳn (nhiều ước tốt cũng có "chết": "mong ông bà không bao giờ chết"),
 * chỉ để người giữ cây đọc trước. Khớp theo TỪ trên chữ thường có dấu + vài biến thể không dấu.
 */
const REVIEW_WORDS = [
  'chết', 'chết đi', 'đi chết', 'chet di', 'di chet', 'tự tử', 'tự sát', 'tự hại', 'tu tu', 'kết liễu',
  'giết', 'xe tông', 'xe đâm', 'xe cán', 'bị đâm', 'tai nạn', 'què', 'tàn tật', 'thương tật',
  'biến mất', 'ghét', 'nguyền', 'đánh đòn', 'spank', 'sex', 'kink', 'bạo hành',
]
const REVIEW_RE = new RegExp(`(^|[^\\p{L}])(${REVIEW_WORDS.join('|')})(?=$|[^\\p{L}])`, 'u')

/** Chữ nhạy cảm đầu tiên tìm thấy (để admin biết vì sao ước bị giữ), hoặc null. */
export function reviewWord(text: string): string | null {
  return REVIEW_RE.exec(text.toLowerCase().normalize('NFC'))?.[2] ?? null
}

export const needsReview = (text: string): boolean => reviewWord(text) !== null
