'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useScene } from '@/store/useScene'
import { getIdToken } from '@/lib/auth'
import { watchNotifyPing } from '@/lib/notifyPing'
import { formatWishTime } from '@/lib/wishMeta'
import Icon from './Icon'

type Item = {
  id: string
  type: string
  actor: string | null
  href: string
  title: string
  text: string
  read: boolean
  createdAt: number
}

const VERB: Record<string, string> = {
  'post-reply': 'đã hồi âm bài của bạn',
  'thread-reply': 'cũng vừa hồi âm bài bạn tham gia',
  'post-hug': 'đã gửi bạn một cái ôm',
  'wish-comment': 'đã bình luận điều ước của bạn',
  'wish-reaction': 'đã thả cảm xúc cho điều ước của bạn',
  'wish-follow': 'đã đồng hành cùng điều ước của bạn',
  'wish-step': 'vừa qua một chặng của điều ước bạn đồng hành',
  'wish-achieved': 'đã đạt được điều ước bạn đồng hành',
  'wish-approved': 'đã đọc và treo điều ước của bạn lên cây',
  'wish-declined': 'đã đọc điều ước của bạn nhưng chưa treo lên cây',
  'grove-invite': 'mời bạn vào cây',
  'grove-join': 'đã vào cây',
  'grove-wish': 'vừa treo điều ước trong cây',
}

async function call(init?: RequestInit) {
  const token = await getIdToken()
  if (!token) return null
  return fetch('/api/notifications', {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
    },
  })
}

/**
 * Dữ liệu thông báo của người đăng nhập: tải khi mở trang / quay lại tab, và REALTIME khi có thông báo mới
 * (nghe doc notifyPing/{uid}, lib/notifyPing) — không hỏi lại định kỳ. Dùng chung cho chuông (PageShell)
 * và menu nút tài khoản ở trang chủ (AccountButton).
 */
export function useNotifications() {
  const user = useScene((s) => s.user)
  const [items, setItems] = useState<Item[]>([])
  const [unread, setUnread] = useState(0)

  const load = useCallback(async () => {
    const r = await call().catch(() => null)
    if (!r?.ok) return
    const b = await r.json().catch(() => null)
    if (!b) return
    setItems(b.items)
    setUnread(b.unread)
  }, [])

  useEffect(() => {
    if (!user) return
    const tick = () => {
      if (document.visibilityState === 'visible') load()
    }
    tick()
    const stop = watchNotifyPing(user.uid, load)
    document.addEventListener('visibilitychange', tick)
    return () => {
      stop()
      document.removeEventListener('visibilitychange', tick)
    }
  }, [user, load])

  const markRead = useCallback((id: string) => {
    setItems((xs) => xs.map((x) => (x.id === id && !x.read ? { ...x, read: true } : x)))
    setUnread((n) => Math.max(0, n - 1))
    call({ method: 'PATCH', body: JSON.stringify({ id }) }).catch(() => {})
  }, [])
  const readAll = useCallback(() => {
    setItems((xs) => xs.map((x) => ({ ...x, read: true })))
    setUnread(0)
    call({ method: 'PATCH', body: '{}' }).catch(() => {})
  }, [])

  return { user, items, unread, load, markRead, readAll }
}

export type Notifications = ReturnType<typeof useNotifications>

/** Bảng danh sách thông báo (đầu bảng + danh sách / câu trống). `lead` = nút đặt trước tiêu đề (vd "quay lại"). */
export function NotificationPanel({
  n,
  onPick,
  lead,
  className = 'ntf-panel',
}: {
  n: Notifications
  onPick: () => void
  lead?: React.ReactNode
  className?: string
}) {
  const router = useRouter()
  const go = (it: Item) => {
    onPick()
    if (!it.read) n.markRead(it.id)
    router.push(it.href)
  }
  return (
    <div className={className} role="dialog" aria-label="Thông báo">
      <div className="ntf-head">
        <b>
          {lead}
          Thông báo
        </b>
        {n.unread > 0 && (
          <button className="ntf-all" onClick={n.readAll}>
            Đánh dấu đã đọc
          </button>
        )}
      </div>
      {n.items.length === 0 ? (
        <p className="ntf-empty">
          Chưa có gì mới. Khi có người hồi âm, ôm hay thả cảm xúc cho bạn, thông báo sẽ hiện ở đây.
        </p>
      ) : (
        <ul className="ntf-list">
          {n.items.map((it) => (
            <li key={it.id}>
              <button className={it.read ? undefined : 'unread'} onClick={() => go(it)}>
                <span className="ntf-line">
                  <b>{it.actor ?? 'Một người ẩn danh'}</b> {VERB[it.type] ?? 'đã tương tác với bạn'}
                </span>
                {it.title && <span className="ntf-title">“{it.title}”</span>}
                {it.text && it.type !== 'post-hug' && <span className="ntf-text">{it.text}</span>}
                <span className="ntf-time">{formatWishTime(it.createdAt)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

/**
 * Nút CHUÔNG thông báo ở đầu các trang PageShell (chỉ hiện khi đã đăng nhập): số chưa đọc + bảng thả xuống.
 * Trang chủ KHÔNG dùng chuông riêng: thông báo nằm trong menu nút tài khoản (AccountButton).
 */
export default function NotificationBell({ variant = 'page' }: { variant?: 'home' | 'page' }) {
  const n = useNotifications()
  const [open, setOpen] = useState(false)
  const boxRef = useRef<HTMLDivElement>(null)

  // bấm ra ngoài -> đóng
  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', onDown)
    return () => document.removeEventListener('pointerdown', onDown)
  }, [open])

  if (!n.user) return null

  return (
    <div className={`ntf ntf-${variant}`} ref={boxRef}>
      <button
        className="ntf-btn"
        aria-label={n.unread ? `Thông báo, ${n.unread} chưa đọc` : 'Thông báo'}
        aria-expanded={open}
        onClick={() => {
          setOpen((v) => !v)
          if (!open) n.load()
        }}
      >
        <Icon name="bell" size={19} />
        {n.unread > 0 && <span className="ntf-n">{n.unread > 9 ? '9+' : n.unread}</span>}
      </button>
      {open && <NotificationPanel n={n} onPick={() => setOpen(false)} />}
    </div>
  )
}
