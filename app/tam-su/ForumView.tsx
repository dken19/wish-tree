'use client'
import { loadSiteStats } from '@/lib/siteStats'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { useScene } from '@/store/useScene'
import PageShell from '@/components/ui/PageShell'
import Icon from '@/components/ui/Icon'
import MoreMenu from '@/components/ui/MoreMenu'
import { FORUM_NAME, FORUM_PATH, TOPICS, TOPIC_KEYS, isForumSort, isTopicKey, loadSeen, type ForumPostSummary } from '@/lib/forum'
import { GoogleButton, PostTicket, authed } from './shared'
import Badge from '@/components/ui/Badge'
import { PIONEER_LIMIT } from '@/lib/forum'
import { TicketSkeleton } from '@/components/ui/Skeleton'

type Resp = { items: ForumPostSummary[]; page: number; total: number; totalPages: number }
type Mine = ForumPostSummary & { hidden: boolean }

function MyPosts() {
  const user = useScene((s) => s.user)
  const [items, setItems] = useState<Mine[] | null>(null)
  const [err, setErr] = useState('')
  const [seen, setSeen] = useState<Record<string, number>>({})

  useEffect(() => {
    if (!user) return
    let alive = true
    authed('/api/forum/mine')
      .then(async (r) => ({ ok: r.ok, b: await r.json().catch(() => ({})) }))
      .then(({ ok, b }) => {
        if (!alive) return
        if (!ok) return setErr(b.error ?? 'Không tải được bài của bạn')
        setSeen(loadSeen())
        setItems(b.items)
      })
      .catch(() => alive && setErr('Không tải được bài của bạn'))
    return () => {
      alive = false
    }
  }, [user])

  if (!user)
    return (
      <div className="acc-login">
        <p>Đăng nhập để xem bài bạn đã viết và những lời hồi âm mới.</p>
        <GoogleButton />
      </div>
    )
  if (err) return <p className="pg-status err">{err}</p>
  if (!items) return <TicketSkeleton count={3} title label="Đang tìm bài của bạn" />
  if (!items.length)
    return (
      <div className="pg-status">
        <p>Bạn chưa viết bài nào.</p>
        <Link className="pg-btn primary" href={`${FORUM_PATH}/viet`}>
          <Icon name="pen" size={16} />
          Viết bài đầu tiên
        </Link>
      </div>
    )
  return (
    <ol className="wl">
      {items.map((p) => (
        <PostTicket key={p.id} p={p} fresh={Math.max(0, p.replyCount - (seen[p.id] ?? 0))} />
      ))}
    </ol>
  )
}

/** Người dùng bấm ✕ trên khối mời viết bài -> nhớ ở localStorage, không hiện lại trên máy này. */
const CTA_HIDE_KEY = 'wish-tree:forum-cta-hidden'

/** CTA mời viết bài: khi còn suất -> "Hãy là người mở lời" + huy hiệu + thanh suất; hết suất -> lời mời chung. */
function WriteCta() {
  const [left, setLeft] = useState<number | null>(null)
  const [hidden, setHidden] = useState(true) // mặc định ẩn tới khi đọc localStorage (tránh nháy hiện rồi tắt)
  const dismiss = () => {
    setHidden(true)
    try {
      localStorage.setItem(CTA_HIDE_KEY, '1')
    } catch {}
  }
  useEffect(() => {
    let alive = true
    loadSiteStats().then((b) => {
        if (!alive || !b) return
        // đọc cờ "đã ẩn" cùng lúc có số suất (trong callback, không setState đồng bộ trong effect)
        let off = false
        try {
          off = localStorage.getItem(CTA_HIDE_KEY) === '1'
        } catch {}
        setHidden(off)
        setLeft(b.pioneersLeft)
      })
    return () => {
      alive = false
    }
  }, [])
  if (left === null || hidden) return null
  const pioneer = left > 0
  return (
    <section className={`fr-cta${pioneer ? ' pioneer' : ''}`} aria-label="Mời viết bài">
      <button type="button" className="fr-cta-x" aria-label="Ẩn thông báo này" title="Ẩn thông báo này" onClick={dismiss}>
        <Icon name="x" size={16} />
      </button>
      <div className="fr-cta-main">
        <p className="fr-cta-k">{pioneer ? 'Hãy là người mở lời' : 'Có điều gì đang đè nặng?'}</p>
        {pioneer ? (
          <p className="fr-cta-t">
            {PIONEER_LIMIT} người đầu tiên chia sẻ tâm sự sẽ nhận huy hiệu <Badge k="mo-loi" />, hiện cạnh tên bạn
            mỗi khi bình luận, hồi âm, và trên trang cá nhân. Mãi mãi.
          </p>
        ) : (
          <p className="fr-cta-t">Kể ra sẽ nhẹ lòng hơn. Kể xong, bạn có thể gắn kèm một điều ước.</p>
        )}
        {pioneer && (
          <div className="fr-cta-meter" aria-label={`Còn ${left} trên ${PIONEER_LIMIT} suất`}>
            <span style={{ width: `${((PIONEER_LIMIT - left) / PIONEER_LIMIT) * 100}%` }} />
            <i>
              Còn <b>{left}</b>/{PIONEER_LIMIT} suất
            </i>
          </div>
        )}
      </div>
      <Link className="pg-btn primary" href={`${FORUM_PATH}/viet`}>
        <Icon name="pen" size={16} />
        {pioneer ? 'Viết bài, nhận huy hiệu' : 'Trải lòng ngay'}
      </Link>
    </section>
  )
}

function pageList(cur: number, total: number): number[] {
  const out: number[] = []
  for (let p = 1; p <= total; p++) {
    if (p === 1 || p === total || Math.abs(p - cur) <= 1) out.push(p)
    else if (out[out.length - 1] !== -1) out.push(-1)
  }
  return out
}

export default function ForumView() {
  const router = useRouter()
  const sp = useSearchParams()
  const mine = sp.get('view') === 'cua-toi'
  const topic = isTopicKey(sp.get('topic')) ? sp.get('topic')! : null
  const sort = isForumSort(sp.get('sort')) ? sp.get('sort')! : 'new'
  const page = Math.max(1, Number(sp.get('page')) || 1)
  const [data, setData] = useState<Resp | null>(null)
  const [err, setErr] = useState('')
  // khoá của lần tải xong gần nhất -> đổi chủ đề/sắp xếp/trang thì danh sách cũ mờ đi tới khi có dữ liệu mới
  const key = `${topic ?? ''}|${sort}|${page}`
  const [doneKey, setDoneKey] = useState('')
  const stale = !!data && doneKey !== key

  const go = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(sp.toString())
    for (const [k, v] of Object.entries(patch)) {
      if (v) next.set(k, v)
      else next.delete(k)
    }
    if (!('page' in patch)) next.delete('page')
    const qs = next.toString()
    router.replace(qs ? `${FORUM_PATH}?${qs}` : FORUM_PATH, { scroll: false })
  }

  useEffect(() => {
    if (mine) return
    let alive = true
    const qs = new URLSearchParams({ sort, page: String(page), ...(topic ? { topic } : {}) })
    const qsKey = `${topic ?? ''}|${sort}|${page}`
    fetch(`/api/forum?${qs}`)
      .then(async (r) => ({ ok: r.ok, b: await r.json().catch(() => ({})) }))
      .then(({ ok, b }) => {
        if (!alive) return
        if (!ok) return setErr(b.error ?? 'Không tải được bài viết')
        setErr('')
        setData(b)
        setDoneKey(qsKey)
      })
      .catch(() => alive && setErr('Không tải được bài viết'))
    return () => {
      alive = false
    }
  }, [mine, topic, sort, page])

  return (
    <PageShell
      title={FORUM_NAME}
      clock={false}
      lead="Ngồi xuống dưới gốc cây, kể điều bạn đang mang. Có thể đăng ẩn danh, mọi người sẽ lắng nghe."
      menu={
        <MoreMenu
          label="Chế độ xem"
          info={data && !mine ? <p className="pg-more-stats"><span><b>{data.total.toLocaleString('vi-VN')}</b> bài tâm sự</span></p> : undefined}
          items={[
            { key: 'all', label: 'Bài của mọi người', icon: 'chat', on: !mine, onSelect: () => go({ view: null }) },
            { key: 'mine', label: 'Bài của tôi', icon: 'user', on: mine, onSelect: () => go({ view: 'cua-toi' }) },
          ]}
        />
      }
    >

      <div className="fr-bar">
        {mine ? (
          <button className="pg-act" onClick={() => go({ view: null })}>
            <Icon name="back" size={16} />
            Bài của mọi người
          </button>
        ) : (
          <span />
        )}
        <Link className="pg-btn primary fr-bar-write" href={`${FORUM_PATH}/viet`} aria-label="Viết bài">
          <Icon name="pen" size={16} />
          <span>Viết bài</span>
        </Link>
      </div>

      {!mine && <WriteCta />}

      {mine ? (
        <MyPosts />
      ) : (
        <>
          <div className="pg-chips" role="group" aria-label="Chủ đề">
            <button className="pg-chip" aria-pressed={!topic} onClick={() => go({ topic: null })}>
              Tất cả
            </button>
            {TOPIC_KEYS.map((k) => (
              <button key={k} className="pg-chip" aria-pressed={topic === k} onClick={() => go({ topic: k })}>
                <i className="pg-dot" style={{ background: TOPICS[k].color }} />
                {TOPICS[k].label}
              </button>
            ))}
          </div>
          <div className="pg-tools">
            <span className="pg-chips fr-sort" role="group" aria-label="Sắp xếp">
              <button className="pg-chip" aria-pressed={sort === 'new'} onClick={() => go({ sort: null })}>
                Mới viết
              </button>
              <button className="pg-chip" aria-pressed={sort === 'hot'} onClick={() => go({ sort: 'hot' })}>
                Vừa có hồi âm
              </button>
            </span>
            {data && <span className="pg-count">{data.total.toLocaleString('vi-VN')} bài</span>}
          </div>

          {err && <p className="pg-status err">{err}</p>}
          {!data && !err && <TicketSkeleton count={4} title label="Đang mở sổ tâm sự" />}
          {data && data.items.length === 0 && (
            <div className="pg-status">
              {/* nút viết đã có ở thanh trên + khối CTA -> trạng thái trống chỉ cần 1 câu */}
              <p>Chưa có bài nào{topic ? ' ở chủ đề này' : ''}. Bạn kể trước nhé?</p>
            </div>
          )}
          {data && data.items.length > 0 && (
            <ol className={`wl${stale ? ' is-stale' : ''}`} aria-busy={stale}>
              {data.items.map((p) => (
                <PostTicket key={p.id} p={p} />
              ))}
            </ol>
          )}
          {data && data.totalPages > 1 && (
            <nav className="pg-pager" aria-label="Phân trang">
              <button className="pg-btn" disabled={page <= 1} onClick={() => go({ page: String(page - 1) })}>
                Trước
              </button>
              {pageList(page, data.totalPages).map((p, i) =>
                p < 0 ? (
                  <span key={`g${i}`} className="pg-gap">
                    …
                  </span>
                ) : (
                  <button
                    key={p}
                    className="pg-btn num"
                    aria-current={p === page ? 'page' : undefined}
                    onClick={() => go({ page: String(p) })}
                  >
                    {p}
                  </button>
                )
              )}
              <button
                className="pg-btn"
                disabled={page >= data.totalPages}
                onClick={() => go({ page: String(page + 1) })}
              >
                Sau
              </button>
            </nav>
          )}
        </>
      )}
    </PageShell>
  )
}
