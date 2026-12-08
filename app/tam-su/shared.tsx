'use client'
// Mảnh dùng chung của Gốc Cây Tâm Sự (client): gọi API kèm token, vé bài, nút báo cáo, nút đăng nhập.
import { useState } from 'react'
import Link from 'next/link'
import { useScene } from '@/store/useScene'
import { getIdToken, signInGoogle } from '@/lib/auth'
import { isFirebaseConfigured } from '@/lib/firebase.client'
import { REPORT_REASONS, splitWishTime, type ReportReason } from '@/lib/wishMeta'
import { TOPICS, isTopicKey, postPath, type ForumPostSummary } from '@/lib/forum'
import Icon from '@/components/ui/Icon'
import ReactionIcon from '@/components/ui/ReactionIcon'
import Badge from '@/components/ui/Badge'
import { TopicMark } from '@/components/ui/ThemeMark'

export async function authed(input: string, init?: RequestInit) {
  const token = await getIdToken()
  return fetch(input, {
    ...init,
    headers: {
      ...(init?.headers ?? {}),
      ...(typeof init?.body === 'string' ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  })
}

export function GoogleButton({ label = 'Tiếp tục với Google' }: { label?: string }) {
  const [err, setErr] = useState('')
  if (!isFirebaseConfigured) return <span className="wt-note">Đăng nhập chưa được cấu hình.</span>
  return (
    <>
      <button
        className="pg-btn primary"
        onClick={() => signInGoogle().catch(() => setErr('Đăng nhập chưa thành công, thử lại nhé'))}
      >
        {label}
      </button>
      {err && <span className="wt-err">{err}</span>}
    </>
  )
}

export function topicOf(t: string) {
  return isTopicKey(t) ? TOPICS[t] : { label: 'Tâm sự', color: '#8a6f9e' }
}

/** Vé 1 bài: cuống = chủ đề + ngày, thân = tiêu đề + trích đoạn + tác giả/số phản hồi/ôm. */
export function PostTicket({ p, fresh }: { p: ForumPostSummary; fresh?: number }) {
  const tp = topicOf(p.topic)
  const [day, time] = splitWishTime(p.createdAt)
  return (
    <li className={`tk fp${p.pinned ? ' fp-pin' : ''}`} style={{ '--tk-c': tp.color } as React.CSSProperties}>
      <div className="tk-stub">
        <TopicMark topic={p.topic} />
        <span className="tk-date">
          {day}
          <br />
          {time}
        </span>
        {p.pinned ? (
          <span className="fp-pinned" title="Bài được ghim" aria-label="Bài được ghim">
            <Icon name="pin" size={18} />
          </span>
        ) : null}
        {fresh ? <span className="tk-stamp fp-new">{fresh} mới</span> : null}
      </div>
      <div className="tk-body">
        <Link className="fp-title" href={postPath(p.no)}>
          {p.title}
        </Link>
        <p className="fp-excerpt">{p.excerpt}</p>
        <div className="tk-meta">
          <span className="fp-by">
            {p.author ?? 'Ẩn danh'}
            {p.badge && <Badge k={p.badge} />}
          </span>
          <span className="fp-stat">
            <Icon name="comment" size={15} />
            {p.replyCount}
          </span>
          <span className="fp-stat">
            <ReactionIcon kind="heart" size={15} />
            {p.hugCount}
          </span>
          {p.imageCount ? (
            <span className="fp-stat" aria-label={`${p.imageCount} ảnh`}>
              <Icon name="camera" size={15} />
              {p.imageCount}
            </span>
          ) : null}
          {p.wishNo ? (
            <span className="fp-stat fp-wish">
              <Icon name="lantern" size={15} />
              Kèm ước #{p.wishNo}
            </span>
          ) : null}
        </div>
      </div>
    </li>
  )
}

/** ⚑ Báo cáo bài / phản hồi -> /api/forum/reports (chỉ người đăng nhập). */
export function ForumReport({ postId, replyId }: { postId: string; replyId?: string }) {
  const user = useScene((s) => s.user)
  const [open, setOpen] = useState(false)
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)

  async function send(reason: ReportReason) {
    setBusy(true)
    try {
      const r = await authed('/api/forum/reports', {
        method: 'POST',
        body: JSON.stringify({ postId, replyId, reason }),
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
      <button className="wt-link" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
        <Icon name="flag" size={16} />
        Báo cáo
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
          <span className="wt-login">
            <span>Đăng nhập để báo cáo</span>
            <GoogleButton label="Google" />
          </span>
        ))}
    </span>
  )
}
