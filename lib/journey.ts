// HÀNH TRÌNH ĐIỀU ƯỚC (client + server): chủ điều ước chia ước thành vài CHẶNG, người khác bấm "Đồng hành"
// để nhận thông báo mỗi khi chủ ước qua một chặng và khi ước "Đã đạt được".
// Lưu ngay trên doc điều ước: `steps: JourneyStep[]` + `followCount`; người đồng hành ở
// `wishes/{id}/follows/{uid}` { on, createdAt } (bỏ đồng hành = on:false, KHÔNG xoá -> bấm lại không báo chủ lần nữa).

export type JourneyStep = {
  /** nội dung chặng */
  t: string
  done: boolean
  /** lúc đánh dấu xong (ms), 0 = chưa */
  at: number
}

export const MAX_STEPS = 7
export const STEP_MIN = 2
export const STEP_MAX = 80

/** Đọc mảng chặng từ Firestore / JSON — bỏ phần tử hỏng, cắt độ dài, tối đa MAX_STEPS. */
export function readSteps(v: unknown): JourneyStep[] {
  if (!Array.isArray(v)) return []
  const out: JourneyStep[] = []
  for (const x of v) {
    if (!x || typeof x !== 'object') continue
    const o = x as Record<string, unknown>
    const t = typeof o.t === 'string' ? o.t.replace(/\s+/g, ' ').trim().slice(0, STEP_MAX) : ''
    if (!t) continue
    const done = o.done === true
    out.push({ t, done, at: done && typeof o.at === 'number' && o.at > 0 ? o.at : 0 })
    if (out.length >= MAX_STEPS) break
  }
  return out
}

/** Kiểm tra danh sách chặng người dùng gửi lên (chỉ phần chữ). */
export function validateStepTexts(texts: unknown): { ok: true; texts: string[] } | { ok: false; reason: string } {
  if (!Array.isArray(texts)) return { ok: false, reason: 'Danh sách chặng không hợp lệ' }
  const clean = texts.map((t) => (typeof t === 'string' ? t.replace(/\s+/g, ' ').trim() : ''))
  if (clean.length > MAX_STEPS) return { ok: false, reason: `Tối đa ${MAX_STEPS} chặng thôi nhé` }
  for (const t of clean) {
    if (t.length < STEP_MIN) return { ok: false, reason: 'Mỗi chặng cần ít nhất vài chữ' }
    if (t.length > STEP_MAX) return { ok: false, reason: `Mỗi chặng tối đa ${STEP_MAX} ký tự` }
  }
  return { ok: true, texts: clean }
}

export const stepsDone = (steps: JourneyStep[]) => steps.reduce((n, s) => n + (s.done ? 1 : 0), 0)

/** Gợi ý chặng khi chủ ước chưa có ý (bấm để điền nhanh). */
export const STEP_IDEAS = ['Bắt đầu tìm hiểu', 'Lên kế hoạch cụ thể', 'Làm được một nửa', 'Thử lần đầu', 'Về đích']
