'use client'
import type { RefObject } from 'react'
import Icon from './Icon'

type Kind = 'bold' | 'italic' | 'marker' | 'quote' | 'list'
const WRAP: Partial<Record<Kind, string>> = { bold: '**', italic: '*', marker: '==' }
const PREFIX: Partial<Record<Kind, string>> = { quote: '> ', list: '- ' }
const TOOLS: { k: Kind; label: string }[] = [
  { k: 'bold', label: 'In đậm' },
  { k: 'italic', label: 'In nghiêng' },
  { k: 'marker', label: 'Tô sáng' },
  { k: 'quote', label: 'Trích dẫn' },
  { k: 'list', label: 'Gạch đầu dòng' },
]

/**
 * Thanh định dạng nhỏ cho textarea (Markdown tối giản, xem `RichText`): bôi chữ rồi bấm nút -> bọc ký hiệu;
 * chưa bôi -> chèn cặp ký hiệu và đặt con trỏ ở giữa. Trích dẫn / danh sách: thêm tiền tố đầu mỗi dòng đã chọn
 * (bấm lần nữa để bỏ). Ctrl/⌘+B, Ctrl/⌘+I do textarea tự gọi qua `onFormatKey`.
 */
export function applyFormat(el: HTMLTextAreaElement, k: Kind, max: number): string | null {
  const { value: v, selectionStart: a, selectionEnd: b } = el
  let next: string
  let s0: number
  let s1: number
  const w = WRAP[k]
  if (w) {
    const sel = v.slice(a, b)
    // đã bọc sẵn -> gỡ
    if (v.slice(a - w.length, a) === w && v.slice(b, b + w.length) === w) {
      next = v.slice(0, a - w.length) + sel + v.slice(b + w.length)
      s0 = a - w.length
      s1 = b - w.length
    } else {
      next = v.slice(0, a) + w + sel + w + v.slice(b)
      s0 = a + w.length
      s1 = b + w.length
    }
  } else {
    const p = PREFIX[k]!
    const start = v.lastIndexOf('\n', a - 1) + 1
    const endIdx = v.indexOf('\n', b)
    const end = endIdx < 0 ? v.length : endIdx
    const lines = v.slice(start, end).split('\n')
    const all = lines.every((l) => l.startsWith(p))
    const done = lines.map((l) => (all ? l.slice(p.length) : l.startsWith(p) ? l : p + l)).join('\n')
    next = v.slice(0, start) + done + v.slice(end)
    s0 = start
    s1 = start + done.length
  }
  if (next.length > max) return null
  // ghi thẳng vào DOM + đặt vùng chọn NGAY (đồng bộ); state React cập nhật sau đó trùng giá trị nên
  // React không đụng lại DOM -> vùng chọn giữ nguyên (đặt trễ bằng rAF dễ đè lên thao tác kế tiếp).
  el.value = next
  el.focus()
  el.setSelectionRange(s0, s1)
  return next
}

export function formatKey(e: React.KeyboardEvent<HTMLTextAreaElement>): Kind | null {
  if (!(e.ctrlKey || e.metaKey) || e.altKey) return null
  const key = e.key.toLowerCase()
  return key === 'b' ? 'bold' : key === 'i' ? 'italic' : null
}

export default function FormatBar({
  target,
  max,
  onChange,
}: {
  target: RefObject<HTMLTextAreaElement | null>
  max: number
  onChange: (v: string) => void
}) {
  return (
    <div className="fmt-bar" role="toolbar" aria-label="Định dạng chữ">
      {TOOLS.map((t) => (
        <button
          key={t.k}
          type="button"
          className="fmt-btn"
          title={t.label}
          aria-label={t.label}
          // giữ vùng chọn của textarea (không để nút cướp focus trước khi đọc selection)
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            const el = target.current
            if (!el) return
            const v = applyFormat(el, t.k, max)
            if (v !== null) onChange(v)
          }}
        >
          <Icon name={t.k} size={17} />
        </button>
      ))}
      <span className="fmt-hint">Bôi chữ rồi bấm để định dạng</span>
    </div>
  )
}
