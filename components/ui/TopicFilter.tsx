'use client'
import { useEffect, useId, useRef, useState } from 'react'
import Icon from './Icon'
import { Mark, type MarkOpt } from './ThemeMark'

/**
 * Bộ lọc chủ đề GỌN: 1 nút (icon phễu / dấu chủ đề đang chọn + tên) -> bấm mới mở bảng chọn chủ đề.
 * Thay hàng chip chủ đề trải ngang ở /dieu-uoc và /tam-su. Đóng khi chọn, bấm ra ngoài hoặc Esc.
 * `className`: class của nút (để khớp thanh lọc của từng trang); `align`: bảng neo mép trái/phải nút.
 */
export default function TopicFilter({
  value,
  options,
  onChange,
  className = 'wf-btn',
  align = 'right',
  allLabel = 'Tất cả chủ đề',
}: {
  value: string | null
  options: MarkOpt[]
  onChange: (key: string | null) => void
  className?: string
  align?: 'left' | 'right'
  allLabel?: string
}) {
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const btn = useRef<HTMLButtonElement>(null)
  const id = useId()
  useEffect(() => {
    if (!open) return
    const down = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false)
    }
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false)
        btn.current?.focus()
      }
    }
    document.addEventListener('pointerdown', down)
    document.addEventListener('keydown', key)
    return () => {
      document.removeEventListener('pointerdown', down)
      document.removeEventListener('keydown', key)
    }
  }, [open])
  const cur = options.find((o) => o.key === value) ?? null
  const pick = (k: string | null) => {
    setOpen(false)
    if (k !== value) onChange(k)
  }
  return (
    <div className="tf" ref={box}>
      <button
        ref={btn}
        type="button"
        className={`${className} tf-btn${cur ? ' on' : ''}`}
        aria-label={`Lọc theo chủ đề: ${cur ? cur.label : allLabel}`}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((o) => !o)}
      >
        {cur ? <Mark icon={cur.icon} label={cur.label} color={cur.color} size={13} solid decorative /> : <Icon name="filter" size={16} />}
        <span className="wf-lbl">{cur ? cur.label : 'Chủ đề'}</span>
        <Icon name="chev" size={14} />
      </button>
      {open && (
        <div className={`pg-more-pop tf-pop${align === 'left' ? ' l' : ''}`} id={id}>
          <div role="menu" aria-label="Chủ đề">
            <button role="menuitemradio" aria-checked={!cur} className="pg-more-item" onClick={() => pick(null)}>
              <span className="tf-all" aria-hidden>
                <Icon name="list" size={15} />
              </span>
              <span>{allLabel}</span>
              {!cur && <Icon name="check" size={16} />}
            </button>
            {options.map((o) => (
              <button
                key={o.key}
                role="menuitemradio"
                aria-checked={o.key === value}
                className="pg-more-item"
                onClick={() => pick(o.key)}
              >
                <Mark icon={o.icon} label={o.label} color={o.color} size={15} solid={false} decorative />
                <span>{o.label}</span>
                {o.key === value && <Icon name="check" size={16} />}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
