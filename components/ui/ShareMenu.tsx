'use client'
import { useEffect, useId, useRef, useState } from 'react'
import Icon from './Icon'

/**
 * MỘT nút "Chia sẻ" -> bảng nhỏ chọn cách: sao chép link · gửi qua ứng dụng (Web Share, nếu máy hỗ trợ)
 * · Facebook. Thay cho hàng 3 nút to dưới tờ ước. Đóng khi chọn, bấm ra ngoài hoặc Esc.
 * `url` = link tuyệt đối để chép/chia sẻ; `fbUrl` = link công khai cho Facebook (mặc định = url).
 */
export default function ShareMenu({
  url,
  fbUrl,
  title,
  text,
  className = '',
  children,
}: {
  url: () => string
  fbUrl?: string
  title: string
  text?: string
  className?: string
  /** mục phụ cuối menu (vd Báo cáo), ngăn bằng đường kẻ */
  children?: React.ReactNode
}) {
  const [open, setOpen] = useState(false)
  const [copied, setCopied] = useState(false)
  const [canShare, setCanShare] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const btn = useRef<HTMLButtonElement>(null)
  const id = useId()

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- navigator chỉ có ở client (tránh lệch hydrate)
    setCanShare(typeof navigator !== 'undefined' && typeof navigator.share === 'function')
  }, [])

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

  async function copy() {
    const u = url()
    try {
      await navigator.clipboard.writeText(u)
    } catch {
      const ta = document.createElement('textarea')
      ta.value = u
      ta.style.position = 'fixed'
      ta.style.opacity = '0'
      document.body.appendChild(ta)
      ta.select()
      document.execCommand('copy')
      ta.remove()
    }
    setCopied(true)
    setTimeout(() => {
      setCopied(false)
      setOpen(false)
    }, 1400)
  }

  const fb = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(fbUrl ?? url())}`

  return (
    <div className={`shm ${className}`} ref={box}>
      <button
        ref={btn}
        className="shm-btn"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={id}
        aria-label="Chia sẻ"
        onClick={() => setOpen((o) => !o)}
      >
        <Icon name="share" size={17} />
        <span>Chia sẻ</span>
      </button>
      {open && (
        <div className="shm-pop" id={id} role="menu" aria-label="Chia sẻ">
          <button role="menuitem" className="shm-item" onClick={copy} aria-live="polite">
            <Icon name={copied ? 'check' : 'link'} size={17} />
            {copied ? 'Đã chép link' : 'Sao chép link'}
          </button>
          {canShare && (
            <button
              role="menuitem"
              className="shm-item"
              onClick={() => {
                setOpen(false)
                navigator.share({ title, text, url: url() }).catch(() => {})
              }}
            >
              <Icon name="share" size={17} />
              Gửi qua ứng dụng…
            </button>
          )}
          <a role="menuitem" className="shm-item" href={fb} target="_blank" rel="noopener noreferrer" onClick={() => setOpen(false)}>
            <Icon name="ext" size={16} />
            Facebook
          </a>
          {children && <div className="shm-extra">{children}</div>}
        </div>
      )}
    </div>
  )
}
