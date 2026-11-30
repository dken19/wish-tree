'use client'
import { useEffect, useState } from 'react'
import { REPORT_REASONS, isReportReason } from '@/lib/wishMeta'
import { postPath } from '@/lib/forum'

type Item = {
  key: string
  postId: string
  replyId: string | null
  no: number | null
  title: string
  text: string
  author: string
  anon: boolean
  status: string
  pinned?: boolean
  count: number
  reasons: Record<string, number>
  lastAt: number
}

const STATUS: Record<string, string> = {
  live: 'đang hiện',
  hidden: 'đã ẩn',
  deleted: 'người viết đã gỡ',
}

// Tab "Tâm sự" của /admin: báo cáo chưa xử lý (bài / hồi âm) + bài mới nhất — Ẩn / Hiện lại.
export default function ForumPanel({ call }: { call: (input: string, init?: RequestInit) => Promise<Response> }) {
  const [view, setView] = useState<'reported' | 'recent'>('reported')
  const [items, setItems] = useState<Item[] | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState<string | null>(null)
  const [nonce, setNonce] = useState(0)

  useEffect(() => {
    let alive = true
    call(`/api/admin/forum?view=${view}`)
      .then(async (r) => ({ ok: r.ok, b: await r.json().catch(() => ({})) }))
      .then(({ ok, b }) => {
        if (!alive) return
        if (!ok) return setError(b.error ?? 'Không tải được')
        setError('')
        setItems(b.items)
      })
      .catch(() => alive && setError('Không tải được'))
    return () => {
      alive = false
    }
  }, [call, view, nonce])

  async function act(it: Item, action: 'hide' | 'show' | 'dismiss' | 'pin' | 'unpin') {
    setBusy(it.key)
    try {
      const r = await call('/api/admin/forum', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ postId: it.postId, replyId: it.replyId, action }),
      })
      if (!r.ok) setError((await r.json().catch(() => ({}))).error ?? 'Lỗi')
      else setNonce((n) => n + 1)
    } finally {
      setBusy(null)
    }
  }

  return (
    <div>
      <div className="pg-chips" role="group" aria-label="Xem">
        <button
          className="pg-chip"
          aria-pressed={view === 'reported'}
          onClick={() => {
            setItems(null)
            setView('reported')
          }}
        >
          Bị báo cáo
        </button>
        <button
          className="pg-chip"
          aria-pressed={view === 'recent'}
          onClick={() => {
            setItems(null)
            setView('recent')
          }}
        >
          Bài mới nhất
        </button>
      </div>
      {error && <p className="pg-status err">{error}</p>}
      {!items && !error && <p className="pg-status">Đang tải…</p>}
      {items && items.length === 0 && <p className="pg-status">Không có gì cần xử lý.</p>}
      {items && items.length > 0 && (
        <ol className="wl">
          {items.map((it) => (
            <li key={it.key} className="tk">
              <div className="tk-stub">
                {it.no ? (
                  <a className="tk-no" href={postPath(it.no)} target="_blank" rel="noreferrer">
                    #{it.no}
                  </a>
                ) : null}
                <span className="tk-date">{it.replyId ? 'Hồi âm' : 'Bài'}</span>
                {it.count > 0 && <span className="tk-stamp">{it.count} báo cáo</span>}
              </div>
              <div className="tk-body">
                <p className="tk-text">
                  <b>{it.title}</b>
                </p>
                <p className="adm-note">{it.text}</p>
                <div className="tk-meta">
                  <span>
                    {it.author}
                    {it.anon ? ' (đăng ẩn danh)' : ''}
                  </span>
                  <span>{STATUS[it.status] ?? it.status}</span>
                  {it.pinned && <span>đang ghim</span>}
                  {Object.entries(it.reasons).map(([k, n]) => (
                    <span key={k}>
                      {isReportReason(k) ? REPORT_REASONS[k] : k}: {n}
                    </span>
                  ))}
                </div>
                <div className="tk-actions">
                  {it.status === 'live' ? (
                    <button className="pg-act" disabled={busy === it.key} onClick={() => act(it, 'hide')}>
                      Ẩn
                    </button>
                  ) : it.status === 'hidden' ? (
                    <button className="pg-act" disabled={busy === it.key} onClick={() => act(it, 'show')}>
                      Hiện lại
                    </button>
                  ) : null}
                  {view === 'recent' && it.status === 'live' && (
                    <button
                      className="pg-act"
                      disabled={busy === it.key}
                      onClick={() => act(it, it.pinned ? 'unpin' : 'pin')}
                    >
                      {it.pinned ? 'Bỏ ghim' : 'Ghim lên đầu'}
                    </button>
                  )}
                  {view === 'reported' && it.status === 'live' && (
                    <button className="pg-act" disabled={busy === it.key} onClick={() => act(it, 'dismiss')}>
                      Bỏ qua
                    </button>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ol>
      )}
    </div>
  )
}
