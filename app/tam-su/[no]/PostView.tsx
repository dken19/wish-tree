'use client'
import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useScene } from '@/store/useScene'
import PageShell from '@/components/ui/PageShell'
import Icon from '@/components/ui/Icon'
import ReactionIcon from '@/components/ui/ReactionIcon'
import { Sticker, StickerBar } from '@/components/ui/Sticker'
import RichText from '@/components/ui/RichText'
import Spinner from '@/components/ui/Spinner'
import PhotoSlider from '@/components/ui/PhotoSlider'
import Badge from '@/components/ui/Badge'
import type { StickerKey } from '@/lib/stickers'
import Link from 'next/link'
import { formatNo, formatWishTime } from '@/lib/wishMeta'
import { THEMES, isThemeKey } from '@/lib/themes'
import {
  FORUM_NAME,
  FORUM_PATH,
  REPLY_MAX,
  markSeen,
  postPath,
  validateReply,
  type ForumPost,
  type ForumPostSummary,
  type ForumReply,
} from '@/lib/forum'
import { ForumReport, GoogleButton, PostTicket, authed, topicOf } from '../shared'
import { CommentSkeleton } from '@/components/ui/Skeleton'
import ShareMenu from '@/components/ui/ShareMenu'
import { TopicMark } from '@/components/ui/ThemeMark'

function Avatar({ src }: { src: string | null }) {
  if (!src) return null
  // eslint-disable-next-line @next/next/no-img-element -- ảnh đại diện nhỏ (Google/Storage)
  return <img src={src} alt="" width={22} height={22} referrerPolicy="no-referrer" />
}

export default function PostView({ post, related = [] }: { post: ForumPost; related?: ForumPostSummary[] }) {
  const router = useRouter()
  const user = useScene((s) => s.user)
  const [items, setItems] = useState<ForumReply[] | null>(null)
  const [loadErr, setLoadErr] = useState('')
  const [hugged, setHugged] = useState(false)
  const [hugs, setHugs] = useState(post.hugCount)
  const [mine, setMine] = useState(false)
  const [text, setText] = useState('')
  const [sticker, setSticker] = useState<StickerKey | null>(null)
  const [anon, setAnon] = useState(post.author === null)
  const [sending, setSending] = useState(false)
  // khoá đồng bộ chống bấm 2 lần (state chỉ có hiệu lực sau lần render kế)
  const sendLock = useRef(false)
  const hugLock = useRef(false)
  const [hugBusy, setHugBusy] = useState(false)
  const [formErr, setFormErr] = useState('')
  // ?huy-hieu=1: vừa đăng bài và nhận huy hiệu Người Mở Lời -> lời chúc mừng (đọc URL ở client, trang là ISR)
  const [congrats, setCongrats] = useState(false)
  useEffect(() => {
    if (new URLSearchParams(location.search).get('huy-hieu') !== '1') return
    // eslint-disable-next-line react-hooks/set-state-in-effect -- chỉ đọc URL sau hydrate
    setCongrats(true)
    history.replaceState(null, '', location.pathname)
  }, [])
  const tp = topicOf(post.topic)

  useEffect(() => {
    let alive = true
    authed(`/api/forum/${post.id}/replies`)
      .then(async (r) => ({ ok: r.ok, b: await r.json().catch(() => ({})) }))
      .then(({ ok, b }) => {
        if (!alive) return
        if (!ok) return setLoadErr(b.error ?? 'Không tải được hồi âm')
        setLoadErr('')
        setItems(b.items)
        setHugged(Boolean(b.hugged))
        setHugs(Number(b.hugCount ?? post.hugCount))
        setMine(Boolean(b.mine))
        if (b.mine) markSeen(post.id, b.items.length)
      })
      .catch(() => alive && setLoadErr('Không tải được hồi âm'))
    return () => {
      alive = false
    }
  }, [post.id, post.hugCount, user?.uid])

  async function hug() {
    if (!user || hugLock.current) return
    hugLock.current = true
    setHugBusy(true)
    setHugged((v) => !v)
    setHugs((n) => n + (hugged ? -1 : 1))
    const r = await authed(`/api/forum/${post.id}/hug`, { method: 'POST' }).catch(() => null)
    const b = r ? await r.json().catch(() => ({})) : {}
    if (r?.ok) {
      setHugged(b.hugged)
      setHugs(b.hugCount)
    } else {
      setHugged(hugged)
      setHugs((n) => n + (hugged ? 1 : -1))
    }
    hugLock.current = false
    setHugBusy(false)
  }

  async function send() {
    const t = text.trim()
    const v = sticker && !t ? { ok: true as const } : validateReply(t, { skipWords: true })
    if (!v.ok) return setFormErr(v.reason)
    if (sendLock.current) return
    sendLock.current = true
    setSending(true)
    setFormErr('')
    try {
      const r = await authed(`/api/forum/${post.id}/replies`, {
        method: 'POST',
        body: JSON.stringify({ text: t, anon, sticker }),
      })
      const b = await r.json().catch(() => ({}))
      if (!r.ok) return setFormErr(b.error ?? 'Gửi chưa được, thử lại nhé')
      const next = [...(items ?? []), b.item as ForumReply]
      setItems(next)
      if (mine) markSeen(post.id, next.length)
      setText('')
      setSticker(null)
    } catch {
      setFormErr('Mất kết nối, thử lại nhé')
    } finally {
      sendLock.current = false
      setSending(false)
    }
  }

  async function remove() {
    if (!confirm('Gỡ bài này? Mọi người sẽ không đọc được nữa.')) return
    const r = await authed(`/api/forum/${post.id}`, { method: 'DELETE' }).catch(() => null)
    if (r?.ok) router.push(`${FORUM_PATH}?view=cua-toi`)
    else alert('Gỡ chưa được, thử lại nhé')
  }

  return (
    <PageShell wide title={FORUM_NAME} clock={false} backLabel={`Về ${FORUM_NAME}`} backHref={FORUM_PATH}>
      {/* desktop >=1040px: bài + hồi âm bên trái, "Đọc thêm" thành cột phải dính khi cuộn */}
      <div className="fr-layout">
      <div className="fr-main">
      {congrats && (
        <div className="fr-congrats" role="status">
          <Badge k="mo-loi" big />
          <p>
            Cảm ơn bạn đã mở lời. Huy hiệu này sẽ hiện cạnh tên bạn mỗi khi bình luận, hồi âm và trên trang cá nhân.
          </p>
          <button className="wt-link" onClick={() => setCongrats(false)} aria-label="Đóng">
            <Icon name="x" size={16} />
          </button>
        </div>
      )}
      <article className="fr-post" style={{ '--tk-c': tp.color } as React.CSSProperties}>
        <div className="fr-post-meta">
          <TopicMark topic={post.topic} />
          <span className="fr-who">
            <Avatar src={post.photo} />
            {post.author ?? 'Ẩn danh'}
            {post.badge && <Badge k={post.badge} />}
          </span>
          <span className="wt-time">{formatWishTime(post.createdAt)}</span>
        </div>
        <h2 className="fr-post-title">{post.title}</h2>
        <div className="fr-post-body">
          <RichText text={post.body} />
        </div>
        {post.images.length > 0 && <PhotoSlider images={post.images} alt={`Ảnh kèm bài: ${post.title}`} />}

        {post.wish && (
          <Link className="fr-wishcard" href={`/dieu-uoc/${post.wish.no}`}>
            <span className="fr-wishcard-k">
              <Icon name="lantern" size={16} />
              Và rồi, mình ước
              <b>{formatNo(post.wish.no)}</b>
            </span>
            <span className="fr-wishcard-t">{post.wish.text}</span>
            <span className="fr-wishcard-go">
              {isThemeKey(post.wish.theme) ? `${THEMES[post.wish.theme].label} · ` : ''}Xem tờ ước trên cây, gửi lời chúc
            </span>
          </Link>
        )}

        <div className="fr-post-actions">
          {user ? (
            <button className={`fr-hug${hugged ? ' on' : ''}`} onClick={hug} aria-pressed={hugged} aria-busy={hugBusy}>
              <ReactionIcon kind="heart" size={18} />
              {hugged ? 'Đã ôm' : 'Ôm một cái'}
              <b>{hugs}</b>
            </button>
          ) : (
            <span className="fr-hug static">
              <ReactionIcon kind="heart" size={18} />
              {hugs} cái ôm
            </span>
          )}
          {/* chia sẻ + hành động phụ (gỡ bài / báo cáo) gom vào MỘT menu */}
          <ShareMenu
            className="fr-share"
            url={() => `${location.origin}${postPath(post.no)}`}
            fbUrl={`https://cayuocnguyen.io.vn${postPath(post.no)}`}
            title={post.title}
          >
            {mine ? (
              <button className="wt-link" onClick={remove}>
                <Icon name="x" size={16} />
                Gỡ bài
              </button>
            ) : (
              <ForumReport postId={post.id} />
            )}
          </ShareMenu>
        </div>
      </article>

      <section className="fr-replies" id="hoi-am" aria-label="Hồi âm">
        <h3 className="pg-count">
          {items ? `${items.length} hồi âm` : `${post.replyCount} hồi âm`}
        </h3>
        {loadErr && <p className="wt-err">{loadErr}</p>}
        {!items && !loadErr && <CommentSkeleton count={Math.min(3, Math.max(1, post.replyCount))} className="fr-list" />}
        {items && items.length === 0 && (
          <p className="wt-note fr-empty">Chưa ai hồi âm. Một lời động viên ngắn cũng đủ ấm rồi.</p>
        )}
        {items && items.length > 0 && (
          <ul className="fr-list">
            {items.map((c) => (
              <li key={c.id} className={c.staff ? 'wt-staff' : c.op ? 'fr-op' : undefined}>
                <div className="wt-head">
                  <Avatar src={c.photo} />
                  <b>{c.author ?? 'Ẩn danh'}</b>
                  {c.badge && <Badge k={c.badge} />}
                  {c.op && <span className="wt-badge">Chủ bài</span>}
                  {c.staff && <span className="wt-badge">Giữ cây</span>}
                  <span className="wt-time">{formatWishTime(c.createdAt)}</span>
                </div>
                {c.sticker && <Sticker k={c.sticker} />}
                {c.text && <p>{c.text}</p>}
                {!c.mine && <ForumReport postId={post.id} replyId={c.id} />}
              </li>
            ))}
          </ul>
        )}

        {user ? (
          <div className="wt-form fr-reply-form">
            <textarea
              maxLength={REPLY_MAX}
              rows={3}
              placeholder={mine ? 'Viết thêm, hoặc cảm ơn mọi người…' : 'Viết vài lời hồi âm, lắng nghe trước, khuyên sau nhé'}
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
            <StickerBar sticker={sticker} onSticker={setSticker} onEmoji={(e) => setText((x) => (x + e).slice(0, REPLY_MAX))} />
            <div className="wt-form-row">
              <label className="fr-check small">
                <input type="checkbox" checked={anon} onChange={(e) => setAnon(e.target.checked)} />
                <span>Ẩn danh</span>
              </label>
              <button className="wt-send" disabled={sending || (!text.trim() && !sticker)} aria-busy={sending} onClick={send}>
                {sending && <Spinner size={14} />}
                {sending ? 'Đang gửi…' : 'Gửi hồi âm'}
              </button>
            </div>
            {formErr && <span className="wt-err">{formErr}</span>}
          </div>
        ) : (
          <div className="wt-login">
            <span>Đăng nhập để hồi âm và gửi một cái ôm</span>
            <GoogleButton label="Google" />
          </div>
        )}
      </section>

      </div>
      {related.length > 0 && (
        <aside className="fr-aside">
          <section className="fp-more" aria-labelledby="fp-more-h">
            <h2 id="fp-more-h" className="fp-more-h">Đọc thêm ở {FORUM_NAME}</h2>
            <ol className="wl">
              {related.map((r) => (
                <PostTicket key={r.id} p={r} />
              ))}
            </ol>
          </section>
        </aside>
      )}
      </div>
    </PageShell>
  )
}
