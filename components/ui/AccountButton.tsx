'use client'
import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useScene } from '@/store/useScene'
import { isFirebaseConfigured } from '@/lib/firebase.client'
import { signInGoogle, signOutUser } from '@/lib/auth'
import Icon from './Icon'
import { useNotifications, NotificationPanel } from './NotificationBell'

// Bản dev chưa có Firebase vẫn hiện nút để xem giao diện (giống Composer); prod thì ẩn.
const SHOW = isFirebaseConfigured || process.env.NODE_ENV !== 'production'

/**
 * Nút hình người cạnh huy hiệu giờ (góc trên-phải trang chủ): bấm mở menu nhỏ.
 * Chưa đăng nhập -> "Tiếp tục với Google"; đã đăng nhập -> ảnh đại diện + "Điều ước của tôi" (/tai-khoan) + "Cây của tôi" (/cay-cua-toi) + Đăng xuất.
 * Mọi mục "của tôi" gom ở đây, không lặp trong NavDock.
 * Thông báo cũng nằm ở đây (trang chủ không có chuông riêng): chấm số chưa đọc trên nút, mục "Thông báo" mở
 * danh sách ngay trong menu (nút quay lại về menu). user lấy từ store (AuthBridge ở HomeClient ghi vào).
 */
export default function AccountButton() {
  const user = useScene((s) => s.user)
  const ntf = useNotifications()
  const [view, setView] = useState<'menu' | 'ntf'>('menu')
  const showToast = useScene((s) => s.showToast)
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const boxRef = useRef<HTMLDivElement>(null)

  // bấm ra ngoài / Esc -> đóng
  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => {
      if (!boxRef.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  if (!SHOW) return null

  const login = async () => {
    if (!isFirebaseConfigured) {
      showToast('Bản dev chưa cấu hình Firebase nên chưa đăng nhập được')
      return
    }
    setBusy(true)
    try {
      await signInGoogle()
      setOpen(false)
    } catch (e) {
      const code = (e as { code?: string })?.code
      if (code !== 'auth/popup-closed-by-user' && code !== 'auth/cancelled-popup-request')
        showToast('Chưa đăng nhập được, thử lại nhé')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="acct" ref={boxRef}>
      <button
        className={`acct-btn${user ? ' in' : ''}`}
        aria-label={
          user ? `Tài khoản: ${user.name}${ntf.unread ? `, ${ntf.unread} thông báo chưa đọc` : ''}` : 'Đăng nhập'
        }
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => {
          setView('menu') // mỗi lần mở lại -> về màn menu
          setOpen((v) => !v)
        }}
      >
        {user?.photo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={user.photo} alt="" width={30} height={30} referrerPolicy="no-referrer" />
        ) : (
          <Icon name="user" size={18} />
        )}
      </button>
      {user && ntf.unread > 0 && (
        <span className="ntf-n acct-n" aria-hidden>
          {ntf.unread > 9 ? '9+' : ntf.unread}
        </span>
      )}

      {open && user && view === 'ntf' && (
        <NotificationPanel
          n={ntf}
          className="ntf-panel acct-ntf"
          onPick={() => setOpen(false)}
          lead={
            <button className="acct-back" aria-label="Quay lại menu" onClick={() => setView('menu')}>
              <Icon name="back" size={18} />
            </button>
          }
        />
      )}
      {open && view === 'menu' && (
        <div className="acct-menu" role="menu">
          {user ? (
            <>
              <p className="acct-who">
                <span>Đang đăng nhập</span>
                <b>{user.name}</b>
              </p>
              <button
                className="acct-item"
                role="menuitem"
                onClick={() => {
                  setView('ntf')
                  ntf.load()
                }}
              >
                <Icon name="bell" size={16} />
                Thông báo
                {ntf.unread > 0 && <span className="acct-count">{ntf.unread > 99 ? '99+' : ntf.unread}</span>}
              </button>
              <Link href="/tai-khoan" className="acct-item" role="menuitem" onClick={() => setOpen(false)}>
                <Icon name="list" size={16} />
                Điều ước của tôi
              </Link>
              <Link href="/cay-cua-toi" className="acct-item" role="menuitem" onClick={() => setOpen(false)}>
                <Icon name="users" size={16} />
                Cây của tôi
              </Link>
              <button
                className="acct-item"
                role="menuitem"
                onClick={() => {
                  signOutUser()
                  setOpen(false)
                }}
              >
                <Icon name="logout" size={16} />
                Đăng xuất
              </button>
            </>
          ) : (
            <>
              <p className="acct-who">
                <b>Đăng nhập để</b>
                <span>điều ước hiện ngay, thẻ lấp lánh, kèm ảnh, để riêng tư (chỉ ai có link mới xem), và đánh dấu ước nào đã đạt được.</span>
              </p>
              <button className="acct-item primary" role="menuitem" disabled={busy} onClick={login}>
                <Icon name="user" size={16} />
                {busy ? 'Đang mở…' : 'Tiếp tục với Google'}
              </button>
              <Link href="/tai-khoan" className="acct-item" role="menuitem" onClick={() => setOpen(false)}>
                <Icon name="list" size={16} />
                Điều ước của tôi
              </Link>
              <Link href="/cay-cua-toi" className="acct-item" role="menuitem" onClick={() => setOpen(false)}>
                <Icon name="users" size={16} />
                Cây của tôi
              </Link>
            </>
          )}
        </div>
      )}
    </div>
  )
}
