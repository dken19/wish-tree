'use client'
import { useEffect, useId, useRef, useState } from 'react'
import Icon, { type IconName } from './Icon'

export type MoreItem = {
  key: string
  label: string
  icon?: IconName
  /** mục đang chọn (chế độ xem hiện tại) */
  on?: boolean
  onSelect: () => void
}

/**
 * Nút "…" cạnh tiêu đề PageShell (prop `menu`): bấm mới mở bảng nhỏ gồm dòng thông tin phụ (số liệu)
 * + các mục chuyển chế độ xem. Thay cho hàng chip/ô số liệu chiếm chỗ đầu trang.
 * Đóng khi chọn mục, bấm ra ngoài hoặc Esc.
 */
export default function MoreMenu({ label = 'Thêm', info, items }: { label?: string; info?: React.ReactNode; items: MoreItem[] }) {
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
  const current = items.find((it) => it.on)
  return (
    <div className="pg-more" ref={box}>
      <button
        ref={btn}
        className="pg-more-btn"
        aria-label={current ? `${label}: đang xem ${current.label}` : label}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((o) => !o)}
      >
        <Icon name="more" size={20} />
      </button>
      {open && (
        <div className="pg-more-pop" id={id}>
          {info && <div className="pg-more-info">{info}</div>}
          {items.length > 0 && (
            <div role="menu" aria-label={label}>
              {items.map((it) => (
                <button
                  key={it.key}
                  role="menuitemradio"
                  aria-checked={!!it.on}
                  className="pg-more-item"
                  onClick={() => {
                    setOpen(false)
                    it.onSelect()
                  }}
                >
                  {it.icon && <Icon name={it.icon} size={17} />}
                  <span>{it.label}</span>
                  {it.on && <Icon name="check" size={16} />}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
