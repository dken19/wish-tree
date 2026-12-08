'use client'
import { useEffect, useRef, useState } from 'react'
import { useScene } from '@/store/useScene'
import Spinner from './Spinner'
import { getIdToken, signInGoogle } from '@/lib/auth'
import { isFirebaseConfigured } from '@/lib/firebase.client'
import { MAX_COMMENT_LEN, validateComment } from '@/lib/profanity'
import { REPORT_REASONS, formatWishTime, type ReportReason } from '@/lib/wishMeta'
import Icon from './Icon'
import { Sticker, StickerBar } from './Sticker'
import type { StickerKey } from '@/lib/stickers'
import type { BadgeKey } from '@/lib/forum'
import Badge from './Badge'
import { CommentSkeleton } from '@/components/ui/Skeleton'

type Comment = {
  id: string
  text: string
  sticker?: StickerKey | null
  /** huy hiệu cạnh tên (Người Mở Lời…) */
  badge?: BadgeKey | null
  author: string
  photo: string | null
  createdAt: number
  mine: boolean
  /** bình luận của người giữ cây (admin) — server đặt */
  staff?: boolean
}

async function authed(input: string, init?: RequestInit) {
  const token = await getIdToken()
  return fetch(input, {
    ...init,
    headers: {
      ...(init?.headers ?? {}),
      ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  })
}

function LoginHint({ what }: { what: string }) {
  const [err, setErr] = useState('')
  if (!isFirebaseConfigured) return null
  return (
    <div className="wt-login">
      <span>Đăng nhập để {what}</span>
      <button
        className="auth-in g"
        onClick={() => signInGoogle().catch(() => setErr('Đăng nhập chưa thành công, thử lại nhé'))}
      >
        Google
      </button>
      {err && <span className="wt-err">{err}</span>}
    </div>
  )
}

/** Bình luận hiện lúc đầu + mỗi lần bấm "Xem bình luận trước". */
const FIRST_SHOWN = 5
const MORE_STEP = 10
/** Bình luận dài hơn ngần này (hoặc nhiều dòng) -> thu gọn 5 dòng + "Xem thêm". */
const LONG_CHARS = 280
const LONG_LINES = 5

/** Giờ ngắn kiểu "vừa xong / 5 phút / 3 giờ / hôm qua / 25/11" (giờ VN), đủ ngày giờ ở title. */
function ago(ms: number, now: number): string {
  if (!ms) return ''
  const s = Math.max(0, (now - ms) / 1000)
  if (s < 60) return 'vừa xong'
  if (s < 3600) return `${Math.floor(s / 60)} phút`
  if (s < 86400) return `${Math.floor(s / 3600)} giờ`
  if (s < 2 * 86400) return 'hôm qua'
  if (s < 7 * 86400) return `${Math.floor(s / 86400)} ngày`
  const sameYear = new Date(ms).getFullYear() === new Date(now).getFullYear()
  return new Date(ms).toLocaleDateString('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    day: 'numeric',
    month: 'numeric',
    ...(sameYear ? {} : { year: 'numeric' }),
  })
}

/** Ảnh đại diện cột trái: ảnh Google / dấu triện người giữ cây / chữ cái đầu tên (luôn đủ cột -> thẳng hàng). */
function CommentAvatar({ c }: { c: Comment }) {
  if (c.staff)
    return (
      <span className="wt-av wt-seal" aria-hidden="true">
        <Icon name="tree" size={15} />
      </span>
    )
  if (c.photo)
    // eslint-disable-next-line @next/next/no-img-element -- ảnh đại diện Google, nhỏ
    return <img className="wt-av" src={c.photo} alt="" width={30} height={30} referrerPolicy="no-referrer" loading="lazy" />
  return (
    <span className="wt-av wt-av-letter" aria-hidden="true">
      {(c.author.trim()[0] ?? '?').toUpperCase()}
    </span>
  )
}

/** Chữ bình luận; dài thì thu gọn, bấm "Xem thêm" để mở hết. */
function CommentText({ text }: { text: string }) {
  const long = text.length > LONG_CHARS || text.split('\n').length > LONG_LINES
  const [open, setOpen] = useState(false)
  return (
    <>
      <p className={long && !open ? 'wt-clamp' : undefined}>{text}</p>
      {long && (
        <button type="button" className="wt-toggle" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
          {open ? 'Thu gọn' : 'Xem thêm'}
        </button>
      )}
    </>
  )
}

/** Nút ⚑ Báo cáo -> chọn lý do -> POST /api/reports (chỉ người đăng nhập). */
export function ReportButton({
  wishId,
  commentId,
  label = 'Báo cáo',
  compact = false,
}: {
  wishId: string
  commentId?: string
  label?: string
  /** chỉ icon cờ nhỏ, mờ (dưới mỗi bình luận — đỡ rối khi có nhiều) */
  compact?: boolean
}) {
  const user = useScene((s) => s.user)
  const [open, setOpen] = useState(false)
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)

  async function send(reason: ReportReason) {
    setBusy(true)
    try {
      const r = await authed('/api/reports', {
        method: 'POST',
        body: JSON.stringify({ wishId, commentId, reason }),
      })
      const b = await r.json().catch(() => ({}))
      if (!r.ok) setMsg(b.error ?? 'Không gửi được báo cáo')
      else {
        setMsg(b.duplicate ? 'Bạn đã báo cáo nội dung này rồi.' : 'Đã gửi báo cáo. Cảm ơn bạn.')
        setOpen(false)
      }
    } catch {
      setMsg('Mất kết nối, thử lại nhé')
    } finally {
      setBusy(false)
    }
  }

  if (msg && !open) return <span className="wt-note">{msg}</span>
  return (
    <span className="wt-report">
      <button
        className={`wt-link${compact ? ' wt-flag' : ''}`}
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label={compact ? label : undefined}
        title={compact ? label : undefined}
      >
        <Icon name="flag" size={compact ? 14 : 16} />
        {!compact && label}
      </button>
      {open &&
        (user ? (
          <span className="wt-reasons">
            {(Object.keys(REPORT_REASONS) as ReportReason[]).map((k) => (
              <button key={k} disabled={busy} onClick={() => send(k)}>
                {REPORT_REASONS[k]}
              </button>
            ))}
            {msg && <span className="wt-err">{msg}</span>}
          </span>
        ) : (
          <LoginHint what="báo cáo" />
        ))}
    </span>
  )
}

/**
 * Bình luận của 1 điều ước: đọc (ai cũng được) + viết/báo cáo (chỉ người đăng nhập Google).
 * Dùng ở WishCard (trên cây) và /dieu-uoc. onCount: báo số bình luận hiện có cho thẻ cha.
 */
export default function WishThread({
  wishId,
  onCount,
}: {
  wishId: string
  onCount?: (n: number) => void
}) {
  const user = useScene((s) => s.user)
  const [items, setItems] = useState<Comment[] | null>(null)
  const [error, setError] = useState('')
  const [text, setText] = useState('')
  const [sticker, setSticker] = useState<StickerKey | null>(null)
  const [sending, setSending] = useState(false)
  const [formErr, setFormErr] = useState('')
  const [shown, setShown] = useState(FIRST_SHOWN)
  // mốc "bây giờ" cho giờ tương đối ("5 phút"): lấy lúc mount, không đổi giữa các lần render
  const [now] = useState(() => Date.now())

  // Tải bình luận (lại khi đổi tài khoản để cập nhật `mine`). setState chỉ trong callback async.
  useEffect(() => {
    let alive = true
    authed(`/api/wishes/${encodeURIComponent(wishId)}/comments`)
      .then(async (r) => ({ ok: r.ok, b: await r.json().catch(() => ({})) }))
      .then(({ ok, b }) => {
        if (!alive) return
        if (!ok) return setError(b.error ?? 'Không tải được bình luận')
        setError('')
        setItems(b.items as Comment[])
        onCount?.(b.items.length)
      })
      .catch(() => alive && setError('Không tải được bình luận'))
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- onCount chỉ để hiển thị số, không cần tải lại
  }, [wishId, user?.uid])

  const sendLock = useRef(false) // khoá đồng bộ chống bấm 2 lần
  async function send() {
    const v = sticker && !text.trim() ? { ok: true as const } : validateComment(text, { skipWords: true })
    if (!v.ok) {
      setFormErr(v.reason)
      return
    }
    if (sendLock.current) return
    sendLock.current = true
    setSending(true)
    setFormErr('')
    try {
      const r = await authed(`/api/wishes/${encodeURIComponent(wishId)}/comments`, {
        method: 'POST',
        body: JSON.stringify({ text: text.trim(), sticker }),
      })
      const b = await r.json().catch(() => ({}))
      if (!r.ok) {
        setFormErr(b.error ?? 'Gửi không thành công, thử lại nhé')
        return
      }
      const next = [...(items ?? []), b.item as Comment]
      setItems(next)
      setShown((n) => n + 1) // giữ nguyên các bình luận đang thấy + cái vừa gửi
      onCount?.(next.length)
      setText('')
      setSticker(null)
    } catch {
      setFormErr('Mất kết nối, thử lại nhé')
    } finally {
      sendLock.current = false
      setSending(false)
    }
  }

  // nhiều bình luận: chỉ hiện vài cái MỚI NHẤT (đọc cũ -> mới, ô viết ngay dưới), bấm để mở dần cái cũ hơn
  const visible = items ? items.slice(-shown) : []
  const older = items ? items.length - visible.length : 0

  return (
    <div className="wish-thread">
      {error && <p className="wt-err">{error}</p>}
      {!items && !error && <CommentSkeleton count={2} />}
      {items && items.length === 0 && <p className="wt-note">Chưa có bình luận. Gửi lời chúc đầu tiên đi.</p>}
      {items && items.length > 0 && (
        <>
          {older > 0 && (
            <button type="button" className="wt-more" onClick={() => setShown((n) => n + MORE_STEP)}>
              <Icon name="up" size={14} />
              Xem {Math.min(older, MORE_STEP)} bình luận trước
              {older > MORE_STEP && <span> · còn {older.toLocaleString('vi-VN')}</span>}
            </button>
          )}
          <ul className="wt-list">
            {visible.map((c) => (
              <li key={c.id} className={`wt-c${c.staff ? ' wt-staff' : ''}${c.mine ? ' wt-mine' : ''}`}>
                <CommentAvatar c={c} />
                <div className="wt-c-body">
                  <div className="wt-head">
                    <b>{c.author}</b>
                    {c.badge && <Badge k={c.badge} />}
                    {c.staff && <span className="wt-badge">Giữ cây</span>}
                    {c.mine && <span className="wt-you">Bạn</span>}
                    <time className="wt-time" dateTime={new Date(c.createdAt).toISOString()} title={formatWishTime(c.createdAt)}>
                      {ago(c.createdAt, now)}
                    </time>
                    {!c.mine && <ReportButton wishId={wishId} commentId={c.id} compact />}
                    </div>
                  {c.sticker && <Sticker k={c.sticker} small />}
                  {c.text && <CommentText text={c.text} />}
                </div>
              </li>
            ))}
          </ul>
        </>
      )}

      {user ? (
        <div className="wt-form">
          <textarea
            maxLength={MAX_COMMENT_LEN}
            rows={2}
            placeholder={`Viết lời chúc, hiện với tên ${user.name}`}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          <StickerBar sticker={sticker} onSticker={setSticker} onEmoji={(e) => setText((t) => (t + e).slice(0, MAX_COMMENT_LEN))} />
          <div className="wt-form-row">
            {formErr ? <span className="wt-err">{formErr}</span> : <span />}
            <button className="wt-send" disabled={sending || (!text.trim() && !sticker)} aria-busy={sending} onClick={send}>
              {sending && <Spinner size={14} />}
              {sending ? 'Đang gửi…' : 'Bình luận'}
            </button>
          </div>
        </div>
      ) : (
        <LoginHint what="bình luận" />
      )}
    </div>
  )
}
