'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import dynamic from 'next/dynamic'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import PageShell from '@/components/ui/PageShell'
import Icon from '@/components/ui/Icon'
import Spinner from '@/components/ui/Spinner'
import MoreMenu from '@/components/ui/MoreMenu'
import ReactionIcon from '@/components/ui/ReactionIcon'
import { THEMES, THEME_KEYS, isThemeKey, type ThemeKey } from '@/lib/themes'
import { validateWish } from '@/lib/profanity'
import { GROVE_LIMITS, GROVE_PATH, groveInviteUrl, type GroveDetail, type GrovePreview, type GroveWish } from '@/lib/grove'
import { splitWishTime } from '@/lib/wishMeta'
import { useScene } from '@/store/useScene'
import { Avatar, DEMO, LoginCard, api, copyText, demoDetail, useAuthGate } from '../shared'
import { BlockSkeleton } from '@/components/ui/Skeleton'

// cây 3D thu nhỏ: chỉ tải three/R3F trên client, sau khi trang đã hiện
const GroveTree3D = dynamic(() => import('@/components/three/GroveTree3D'), {
  ssr: false,
  loading: () => <div className="gv-3d gv-3d-wait" aria-hidden />,
})

type Tab = 'uoc' | 'viet' | 'nguoi' | 'cai-dat'
type State =
  | { kind: 'loading' }
  | { kind: 'member'; grove: GroveDetail }
  | { kind: 'preview'; preview: GrovePreview }
  | { kind: 'closed'; message: string }

/** /cay-cua-toi/[id] — thành viên: đọc/treo ước, thành viên, mời; người ngoài có link mời: thẻ "Vào cây". */
export default function GroveView({ id, inviteCode }: { id: string; inviteCode: string | null }) {
  const router = useRouter()
  const { user, ready } = useAuthGate()
  const [state, setState] = useState<State>(() => {
    if (!DEMO) return { kind: 'loading' }
    // bản dev: cây "demo-cty" = người ngoài mở link mời (xem thẻ Vào cây)
    if (id === 'demo-cty') return { kind: 'preview', preview: { id, name: 'Team Marketing 2027', desc: 'Ước cho năm mới bùng nổ', ownerName: 'Chị Hà', memberCount: 12 } }
    const g = demoDetail(id)
    return g ? { kind: 'member', grove: g } : { kind: 'closed', message: 'Không tìm thấy cây' }
  })
  const [nonce, setNonce] = useState(0)
  const [tab, setTab] = useState<Tab>('uoc')

  useEffect(() => {
    if (DEMO || !user) return
    let alive = true
    api<{ grove?: GroveDetail; preview?: GrovePreview }>(`/api/groves/${encodeURIComponent(id)}${inviteCode ? `?moi=${encodeURIComponent(inviteCode)}` : ''}`)
      .then(({ ok, body }) => {
        if (!alive) return
        if (ok && body.grove) {
          setState({ kind: 'member', grove: body.grove })
          // đã là thành viên: bỏ mã mời khỏi thanh địa chỉ
          if (inviteCode) router.replace(`${GROVE_PATH}/${id}`)
        } else if (ok && body.preview) setState({ kind: 'preview', preview: body.preview })
        else setState({ kind: 'closed', message: body.error ?? 'Không tìm thấy cây' })
      })
      .catch(() => alive && setState({ kind: 'closed', message: 'Mạng chập chờn, tải lại trang nhé' }))
    return () => {
      alive = false
    }
  }, [user, id, inviteCode, nonce, router])

  const title = state.kind === 'member' ? state.grove.name : state.kind === 'preview' ? state.preview.name : 'Cây của tôi'
  const lead = state.kind === 'member' ? state.grove.desc || undefined : undefined
  const g = state.kind === 'member' ? state.grove : null

  // số liệu + các mục của cây gom vào nút "…" cạnh tiêu đề (đỡ tốn chỗ đầu trang)
  const menu = g && (
    <MoreMenu
      label="Mục trong cây"
      info={
        <p className="pg-more-stats">
          <span>
            <b>{g.memberCount}</b> thành viên · <b>{g.wishCount}</b> điều ước
          </span>
          <span>Cây kín: chỉ thành viên mới đọc được điều ước.</span>
        </p>
      }
      items={[
        { key: 'uoc', label: 'Điều ước', icon: 'tree', on: tab === 'uoc', onSelect: () => setTab('uoc') },
        { key: 'viet', label: 'Treo điều ước', icon: 'pen', on: tab === 'viet', onSelect: () => setTab('viet') },
        { key: 'nguoi', label: 'Thành viên · Mời', icon: 'users', on: tab === 'nguoi', onSelect: () => setTab('nguoi') },
        ...(g.role === 'owner'
          ? [{ key: 'cai-dat', label: 'Cài đặt cây', icon: 'pin' as const, on: tab === 'cai-dat', onSelect: () => setTab('cai-dat') }]
          : []),
      ]}
    />
  )

  return (
    <PageShell title={title} lead={lead} clock={false} backHref={GROVE_PATH} backLabel="Cây của tôi" menu={menu}>
      {!ready && <p className="pg-status">Đang kiểm tra đăng nhập…</p>}
      {ready && !user && (
        <LoginCard
          text={
            inviteCode
              ? 'Bạn được mời vào một cây ước của nhóm. Đăng nhập để xem và vào cây.'
              : 'Cây này là cây kín của một nhóm. Đăng nhập để xem nếu bạn là thành viên.'
          }
        />
      )}
      {user && state.kind === 'loading' && (
        // giữ chỗ đúng khung cây 3D + băng tờ ước -> không nhảy khi cây hiện
        <div aria-busy="true" aria-label="Đang tải cây">
          <div className="gv-3d gv-3d-wait" aria-hidden />
          <BlockSkeleton lines={3} h={120} />
        </div>
      )}
      {user && state.kind === 'closed' && (
        <div className="gv-closed">
          <Icon name="lock" size={22} />
          <p>{state.message}. Cây kín chỉ thành viên mới xem được. Nếu bạn được mời, xin người trong cây gửi lại link mời.</p>
          <Link className="pg-btn" href={GROVE_PATH}>
            Cây của tôi
          </Link>
        </div>
      )}
      {user && state.kind === 'preview' && (
        <JoinCard preview={state.preview} code={inviteCode ?? ''} onJoined={() => setNonce((n) => n + 1)} />
      )}
      {user && state.kind === 'member' && (
        <Member
          grove={state.grove}
          tab={tab}
          setTab={setTab}
          onChange={(next) => setState({ kind: 'member', grove: next })}
          onGone={() => router.push(GROVE_PATH)}
        />
      )}
    </PageShell>
  )
}

function JoinCard({ preview, code, onJoined }: { preview: GrovePreview; code: string; onJoined: () => void }) {
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  return (
    <div className="gv-join">
      <GroveTree3D seed={preview.id} wishes={[]} />
      <p className="gv-join-k">Bạn được mời vào cây</p>
      <h2>{preview.name}</h2>
      {preview.desc && <p className="gv-join-desc">{preview.desc}</p>}
      <p className="gv-join-meta">
        {preview.ownerName} trồng · {preview.memberCount} thành viên
      </p>
      <button
        className="pg-btn primary"
        disabled={busy}
        onClick={async () => {
          setBusy(true)
          setErr('')
          const { ok, body } = await api(`/api/groves/${encodeURIComponent(preview.id)}/join`, { method: 'POST', body: { code } }).catch(() => ({ ok: false, body: { error: 'Mạng chập chờn, thử lại nhé' } }))
          setBusy(false)
          if (ok || DEMO) onJoined()
          else setErr(body.error ?? 'Chưa vào được, thử lại nhé')
        }}
      >
        {busy && <Spinner />}
        Vào cây
      </button>
      {err && <p className="pg-status err">{err}</p>}
      <p className="gv-note">Vào rồi bạn đọc được điều ước của mọi người trong cây và treo ước của mình. Người ngoài cây không thấy gì.</p>
    </div>
  )
}

function Member({
  grove,
  tab,
  setTab,
  onChange,
  onGone,
}: {
  grove: GroveDetail
  tab: Tab
  setTab: (t: Tab) => void
  onChange: (g: GroveDetail) => void
  onGone: () => void
}) {
  const owner = grove.role === 'owner'
  const back = (
    <button className="pg-act gv-back" onClick={() => setTab('uoc')}>
      <Icon name="back" size={16} />
      Về cây
    </button>
  )
  return (
    <>
      {/* 'uoc' và 'viet' dùng CHUNG một <Wishes> (giữ tờ đang xem khi qua lại) */}
      {(tab === 'uoc' || tab === 'viet') && (
        <Wishes grove={grove} onChange={onChange} writing={tab === 'viet'} setTab={setTab} />
      )}
      {tab === 'nguoi' && (
        <>
          {back}
          <People grove={grove} onChange={onChange} onGone={onGone} />
        </>
      )}
      {tab === 'cai-dat' && owner && (
        <>
          {back}
          <Settings grove={grove} onChange={onChange} onGone={onGone} />
        </>
      )}
    </>
  )
}

function Wishes({ grove, onChange, writing, setTab }: { grove: GroveDetail; onChange: (g: GroveDetail) => void; writing: boolean; setTab: (t: Tab) => void }) {
  const showToast = useScene((s) => s.showToast)
  const [text, setText] = useState('')
  const [theme, setTheme] = useState<ThemeKey>('mo')
  const [busy, setBusy] = useState<string | null>(null)
  const [err, setErr] = useState('')
  const [active, setActive] = useState<string | null>(null)
  const [view, setView] = useState<'slide' | 'list'>('slide')
  const lock = useRef(false)
  const rail = useRef<HTMLDivElement>(null)
  const raf = useRef(0)
  const wishes = grove.wishes
  // tờ đang xem: mặc định tờ mới nhất; tờ đã bị gỡ thì về tờ đầu
  const cur = active && wishes.some((w) => w.id === active) ? active : (wishes[0]?.id ?? null)
  const idx = Math.max(0, wishes.findIndex((w) => w.id === cur))

  const goTo = useCallback((i: number, smooth = true) => {
    const el = rail.current
    const card = el?.children[i] as HTMLElement | undefined
    if (!el || !card) return
    el.scrollTo({ left: card.offsetLeft - (el.clientWidth - card.offsetWidth) / 2, behavior: smooth ? 'smooth' : 'auto' })
  }, [])

  // băng trượt: tờ nằm giữa khung = tờ đang xem (cây 3D xoay + làm nổi tờ đó)
  const onRail = () => {
    cancelAnimationFrame(raf.current)
    raf.current = requestAnimationFrame(() => {
      const el = rail.current
      if (!el) return
      const mid = el.scrollLeft + el.clientWidth / 2
      let best = 0
      let bestD = Infinity
      Array.from(el.children).forEach((c, i) => {
        const h = c as HTMLElement
        const d = Math.abs(h.offsetLeft + h.offsetWidth / 2 - mid)
        if (d < bestD) {
          bestD = d
          best = i
        }
      })
      const id = wishes[best]?.id
      if (id && id !== cur) setActive(id)
    })
  }
  useEffect(() => () => cancelAnimationFrame(raf.current), [])

  // bấm tờ trên cây 3D -> trượt tới tờ đó (hoặc cuộn tới trong danh sách)
  const pick = (wid: string) => {
    setActive(wid)
    const i = wishes.findIndex((w) => w.id === wid)
    if (view === 'slide') {
      goTo(i)
      rail.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
    } else document.getElementById(`gw-${wid}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }

  // đổi chế độ xem: về băng trượt thì nhảy ngay tới tờ đang chọn
  useEffect(() => {
    if (view === 'slide' && !writing) goTo(idx, false)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- chỉ khi đổi chế độ / quay lại từ ô viết
  }, [view, writing])

  const send = async () => {
    const v = validateWish(text)
    if (!v.ok) {
      setErr(v.reason)
      return
    }
    if (lock.current) return
    lock.current = true
    setBusy('send')
    setErr('')
    try {
      let wish: GroveWish
      if (DEMO) wish = { id: `d${Date.now()}`, text: text.trim(), theme, author: 'Người thử nghiệm', photo: null, hearts: 0, hearted: false, mine: true, createdAt: Date.now() }
      else {
        const { ok, body } = await api<{ wish: GroveWish }>(`/api/groves/${encodeURIComponent(grove.id)}/wishes`, { method: 'POST', body: { text, theme } })
        if (!ok) {
          setErr(body.error ?? 'Chưa treo được, thử lại nhé')
          return
        }
        wish = body.wish
      }
      onChange({ ...grove, wishes: [wish, ...grove.wishes], wishCount: grove.wishCount + 1 })
      setText('')
      setActive(wish.id)
      setView('slide')
      setTab('uoc')
      requestAnimationFrame(() => goTo(0))
      showToast('Đã treo điều ước lên cây của nhóm')
    } catch {
      setErr('Mạng chập chờn, thử lại nhé')
    } finally {
      lock.current = false
      setBusy(null)
    }
  }

  const heart = async (w: GroveWish) => {
    if (busy) return
    const flip = (x: GroveWish, on: boolean, n: number) => ({ ...x, hearted: on, hearts: n })
    const opt = flip(w, !w.hearted, Math.max(0, w.hearts + (w.hearted ? -1 : 1)))
    onChange({ ...grove, wishes: grove.wishes.map((x) => (x.id === w.id ? opt : x)) })
    if (DEMO) return
    const { ok, body } = await api<{ hearted: boolean; hearts: number }>(`/api/groves/${encodeURIComponent(grove.id)}/wishes`, { method: 'PATCH', body: { wid: w.id, action: 'heart' } }).catch(() => ({ ok: false, body: {} as { hearted: boolean; hearts: number; error?: string } }))
    if (!ok) {
      onChange({ ...grove, wishes: grove.wishes.map((x) => (x.id === w.id ? w : x)) })
      showToast(body.error ?? 'Chưa thả tim được, thử lại nhé')
    }
  }

  const remove = async (w: GroveWish) => {
    if (busy || !confirm('Gỡ điều ước này khỏi cây?')) return
    setBusy(w.id)
    const res = DEMO ? { ok: true, body: {} as { error?: string } } : await api(`/api/groves/${encodeURIComponent(grove.id)}/wishes?wid=${encodeURIComponent(w.id)}`, { method: 'DELETE' }).catch(() => ({ ok: false, body: { error: 'Mạng chập chờn' } as { error?: string } }))
    setBusy(null)
    if (!res.ok) {
      showToast(res.body.error ?? 'Chưa gỡ được, thử lại nhé')
      return
    }
    onChange({ ...grove, wishes: grove.wishes.filter((x) => x.id !== w.id), wishCount: Math.max(0, grove.wishCount - 1) })
  }

  return (
    <>
      <div className="gv-stage">
        <GroveTree3D seed={grove.id} wishes={wishes} active={view === 'slide' ? cur : active} onPick={pick} />
        {wishes.length === 0 ? (
          !writing && (
            <div className="gv-stage-empty">
              <p>Cây còn trống. Treo tờ ước đầu tiên của nhóm nhé.</p>
              <button className="pg-btn primary" onClick={() => setTab('viet')}>
                <Icon name="pen" size={16} />
                Treo điều ước
              </button>
            </div>
          )
        ) : writing ? null : (
          <p className="gv-stage-hint">Kéo ngang để xoay cây · bấm một tờ để đọc</p>
        )}
      </div>

      {!writing && wishes.length > 0 && (
        <section className="gv-read" aria-labelledby="gv-read-h">
          <div className="gv-read-head">
            <h2 id="gv-read-h" className="gv-h3">
              Điều ước trong cây
              {view === 'slide' && (
                <span className="gv-pos" aria-live="polite">
                  {idx + 1}/{wishes.length}
                </span>
              )}
            </h2>
            <button className="pg-act" onClick={() => setView(view === 'slide' ? 'list' : 'slide')} aria-pressed={view === 'list'}>
              <Icon name={view === 'slide' ? 'list' : 'leaf'} size={16} />
              {view === 'slide' ? `Xem tất cả (${wishes.length})` : 'Xem dạng trượt'}
            </button>
          </div>

          {view === 'slide' ? (
            <div className="gv-slider">
              <div className="gv-rail" ref={rail} onScroll={onRail} role="list" aria-label="Điều ước, vuốt ngang để xem">
                {wishes.map((w) => (
                  <WishTicket
                    key={w.id}
                    w={w}
                    role="listitem"
                    className={`gv-slide${w.id === cur ? ' is-active' : ''}`}
                    owner={grove.role === 'owner'}
                    busy={busy}
                    onHeart={heart}
                    onRemove={remove}
                  />
                ))}
              </div>
              {wishes.length > 1 && (
                <>
                  <button className="gv-nav prev" aria-label="Điều ước trước" disabled={idx === 0} onClick={() => goTo(idx - 1)}>
                    <Icon name="back" size={20} />
                  </button>
                  <button className="gv-nav next" aria-label="Điều ước sau" disabled={idx === wishes.length - 1} onClick={() => goTo(idx + 1)}>
                    <Icon name="back" size={20} />
                  </button>
                </>
              )}
            </div>
          ) : (
            <ol className="wl gv-wishes">
              {wishes.map((w) => (
                <WishTicket
                  key={w.id}
                  as="li"
                  id={`gw-${w.id}`}
                  w={w}
                  className={`gv-wish${active === w.id ? ' is-active' : ''}`}
                  owner={grove.role === 'owner'}
                  busy={busy}
                  onHeart={heart}
                  onRemove={remove}
                />
              ))}
            </ol>
          )}
        </section>
      )}

      {writing && (
      <form
        className="gv-compose"
        onSubmit={(e) => {
          e.preventDefault()
          send()
        }}
      >
        <label htmlFor="gv-text" className="gv-h3">
          Treo một điều ước lên cây này
        </label>
        <textarea
          id="gv-text"
          value={text}
          maxLength={160}
          rows={3}
          autoFocus
          placeholder="Chỉ người trong cây mới đọc được…"
          onChange={(e) => {
            setText(e.target.value)
            setErr('')
          }}
        />
        <div className="pg-chips gv-themes" role="group" aria-label="Chủ đề">
          {THEME_KEYS.map((k) => (
            <button
              key={k}
              type="button"
              aria-pressed={theme === k}
              className="pg-chip"
              onClick={() => setTheme(k)}
            >
              <i className="pg-dot" style={{ background: THEMES[k].color }} />
              {THEMES[k].label}
            </button>
          ))}
        </div>
        {err && <p className="pg-status err">{err}</p>}
        <div className="gv-actions">
          <span className="gv-count">{text.length}/160</span>
          <button className="pg-btn primary" type="submit" disabled={!!busy} aria-busy={busy === 'send'}>
            {busy === 'send' && <Spinner />}
            Treo lên cây
          </button>
          <button className="pg-btn" type="button" onClick={() => setTab('uoc')} disabled={busy === 'send'}>
            Thôi
          </button>
        </div>
      </form>
      )}

      {!writing && grove.memberCount < 2 && (
        <button className="gv-nudge" onClick={() => setTab('nguoi')}>
          <Icon name="users" size={18} />
          Cây mới có mình bạn. Mời cả nhóm vào để cùng treo ước.
        </button>
      )}

    </>
  )
}

/** "06/12 · 20:00" (bỏ năm nếu là năm nay) */
function shortTime(ms: number) {
  const [day, time] = splitWishTime(ms)
  const d = day.endsWith(`/${new Date().getFullYear()}`) ? day.slice(0, -5) : day
  return `${d} · ${time}`
}

/** Một tờ ước = VÉ điều ước như /dieu-uoc (cuống ngày giờ | thân chữ ước), dùng cho cả băng trượt lẫn danh sách. */
function WishTicket({
  w,
  as: Tag = 'article',
  id,
  role,
  className,
  owner,
  busy,
  onHeart,
  onRemove,
}: {
  w: GroveWish
  as?: 'article' | 'li'
  id?: string
  role?: string
  className: string
  owner: boolean
  busy: string | null
  onHeart: (w: GroveWish) => void
  onRemove: (w: GroveWish) => void
}) {
  const [day, time] = shortTime(w.createdAt).split(' · ')
  const t = isThemeKey(w.theme) ? THEMES[w.theme] : null
  return (
    <Tag id={id} role={role} className={`tk ${className}`} style={{ '--tk-c': t?.color } as React.CSSProperties}>
      <div className="tk-stub">
        <span className="tk-date">
          {day}
          <br />
          {time}
        </span>
      </div>
      <div className="tk-body">
        <p className="tk-text">{w.text}</p>
        <div className="tk-meta">
          <span className="gv-author">
            <Avatar name={w.author} photo={w.photo} size={22} />
            {w.author}
          </span>
          {t && (
            <span className="tk-theme">
              <i className="pg-dot" style={{ background: t.color }} />
              {t.label}
            </span>
          )}
        </div>
        <div className="tk-actions">
          <button className={`pg-act gv-heart${w.hearted ? ' on' : ''}`} aria-pressed={w.hearted} onClick={() => onHeart(w)}>
            <ReactionIcon kind="heart" size={16} />
            {w.hearts > 0 ? `Thương · ${w.hearts}` : 'Thương'}
          </button>
          {(w.mine || owner) && (
            <button className="pg-act" onClick={() => onRemove(w)} disabled={busy === w.id} aria-label="Gỡ điều ước này">
              Gỡ
            </button>
          )}
        </div>
      </div>
    </Tag>
  )
}

function InvitePanel({ grove }: { grove: GroveDetail }) {
  const [copied, setCopied] = useState(false)
  const [target, setTarget] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [canShare, setCanShare] = useState(false)
  useEffect(() => {
    const r = requestAnimationFrame(() => setCanShare(typeof navigator !== 'undefined' && !!navigator.share))
    return () => cancelAnimationFrame(r)
  }, [])
  const link = () => groveInviteUrl(window.location.origin, grove.id, grove.inviteCode)

  const invite = async () => {
    if (!target.trim() || busy) return
    setBusy(true)
    setMsg(null)
    if (DEMO) {
      setBusy(false)
      setMsg({ ok: true, text: 'Đã gửi lời mời (bản xem thử, không lưu).' })
      setTarget('')
      return
    }
    const { ok, body } = await api<{ message?: string }>(`/api/groves/${encodeURIComponent(grove.id)}/invites`, { method: 'POST', body: { target } }).catch(() => ({ ok: false, body: { error: 'Mạng chập chờn, thử lại nhé' } as { message?: string; error?: string } }))
    setBusy(false)
    setMsg({ ok, text: (ok ? body.message : body.error) ?? (ok ? 'Đã gửi lời mời' : 'Chưa mời được') })
    if (ok) setTarget('')
  }

  return (
    <section className="gv-invite-panel" aria-labelledby="gv-invite-h">
      <h2 id="gv-invite-h" className="gv-h3">
        Mời thêm người
      </h2>
      <div className="gv-link">
        <p>Ai có link và đăng nhập Google là vào được cây. Chỉ gửi cho người trong nhóm nhé.</p>
        <div className="gv-actions">
          <button
            className="pg-btn primary"
            onClick={async () => {
              await copyText(link())
              setCopied(true)
              setTimeout(() => setCopied(false), 2200)
            }}
            aria-live="polite"
          >
            <Icon name={copied ? 'check' : 'link'} size={16} />
            {copied ? 'Đã chép link mời' : 'Chép link mời'}
          </button>
          {canShare && (
            <button
              className="pg-btn"
              onClick={() => navigator.share({ title: grove.name, text: `Vào cây ước "${grove.name}" của nhóm mình nhé`, url: link() }).catch(() => {})}
            >
              <Icon name="share" size={16} />
              Gửi qua…
            </button>
          )}
        </div>
      </div>
      <form
        className="gv-by"
        onSubmit={(e) => {
          e.preventDefault()
          invite()
        }}
      >
        <label htmlFor="gv-target">Hoặc mời bằng email, mã người dùng</label>
        <div className="gv-by-row">
          <input
            id="gv-target"
            value={target}
            onChange={(e) => {
              setTarget(e.target.value)
              setMsg(null)
            }}
            placeholder="ban@gmail.com hoặc ABCD-EFGH"
            autoComplete="off"
            inputMode="email"
          />
          <button className="pg-btn" type="submit" disabled={busy || !target.trim()} aria-busy={busy}>
            {busy && <Spinner />}
            Mời
          </button>
        </div>
        {msg && <p className={`pg-status${msg.ok ? '' : ' err'}`}>{msg.text}</p>}
        <p className="gv-note">
          Người được mời sẽ thấy lời mời ở trang Cây của tôi và bấm nhận mới vào cây. Mã người dùng nằm ở trang Cây của tôi của mỗi người.
        </p>
      </form>
    </section>
  )
}

function People({ grove, onChange, onGone }: { grove: GroveDetail; onChange: (g: GroveDetail) => void; onGone: () => void }) {
  const showToast = useScene((s) => s.showToast)
  const [busy, setBusy] = useState<string | null>(null)
  const owner = grove.role === 'owner'

  const removeMember = async (uid: string, name: string) => {
    if (busy || !confirm(`Mời ${name} ra khỏi cây? Người này sẽ không xem được điều ước trong cây nữa.`)) return
    setBusy(uid)
    const res = DEMO ? { ok: true, body: {} as { error?: string } } : await api(`/api/groves/${encodeURIComponent(grove.id)}`, { method: 'PATCH', body: { action: 'remove', uid } })
    setBusy(null)
    if (!res.ok) return showToast(res.body.error ?? 'Chưa được, thử lại nhé')
    onChange({ ...grove, members: grove.members.filter((m) => m.uid !== uid), memberCount: Math.max(1, grove.memberCount - 1) })
  }
  const leave = async () => {
    if (busy || !confirm('Rời cây này? Bạn sẽ không xem được điều ước trong cây nữa, trừ khi được mời lại.')) return
    setBusy('leave')
    const res = DEMO ? { ok: true, body: {} as { error?: string } } : await api(`/api/groves/${encodeURIComponent(grove.id)}`, { method: 'PATCH', body: { action: 'leave' } })
    setBusy(null)
    if (!res.ok) return showToast(res.body.error ?? 'Chưa rời được, thử lại nhé')
    onGone()
  }

  return (
    <>
      <InvitePanel grove={grove} />
      <section className="gv-sec" aria-labelledby="gv-mem-h">
        <h2 id="gv-mem-h" className="gv-h3">
          {grove.memberCount} thành viên
        </h2>
        <ul className="gv-members">
          {grove.members.map((m) => (
            <li key={m.uid}>
              <Avatar name={m.name} photo={m.photo} size={36} />
              <span className="gv-mem-name">
                {m.name}
                {m.me && <small> (bạn)</small>}
              </span>
              {m.role === 'owner' && <span className="gv-role">Chủ cây</span>}
              {owner && !m.me && (
                <button className="pg-act" disabled={busy === m.uid} onClick={() => removeMember(m.uid, m.name)}>
                  Mời ra
                </button>
              )}
            </li>
          ))}
        </ul>
        {!owner && (
          <button className="pg-act gv-leave" onClick={leave} disabled={busy === 'leave'}>
            <Icon name="logout" size={16} />
            Rời cây
          </button>
        )}
      </section>
    </>
  )
}

function Settings({ grove, onChange, onGone }: { grove: GroveDetail; onChange: (g: GroveDetail) => void; onGone: () => void }) {
  const showToast = useScene((s) => s.showToast)
  const [name, setName] = useState(grove.name)
  const [desc, setDesc] = useState(grove.desc)
  const [busy, setBusy] = useState<string | null>(null)
  const [err, setErr] = useState('')

  const call = async (key: string, body: unknown, method = 'PATCH') => {
    setBusy(key)
    setErr('')
    const res = DEMO ? { ok: true, body: { inviteCode: 'demoMaMoiMoi' } as { inviteCode?: string; error?: string } } : await api<{ inviteCode?: string }>(`/api/groves/${encodeURIComponent(grove.id)}`, { method, body }).catch(() => ({ ok: false, body: { error: 'Mạng chập chờn, thử lại nhé' } as { inviteCode?: string; error?: string } }))
    setBusy(null)
    if (!res.ok) setErr(res.body.error ?? 'Chưa lưu được, thử lại nhé')
    return res
  }

  return (
    <section className="gv-settings">
      <form
        className="gv-form"
        onSubmit={async (e) => {
          e.preventDefault()
          if ((await call('save', { name, desc })).ok) {
            onChange({ ...grove, name: name.trim(), desc: desc.trim() })
            showToast('Đã lưu')
          }
        }}
      >
        <label>
          <span>Tên cây</span>
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={GROVE_LIMITS.nameMax} required />
        </label>
        <label>
          <span>Lời giới thiệu</span>
          <input value={desc} onChange={(e) => setDesc(e.target.value)} maxLength={GROVE_LIMITS.descMax} />
        </label>
        <div className="gv-actions">
          <button className="pg-btn primary" type="submit" disabled={!!busy}>
            {busy === 'save' && <Spinner />}
            Lưu
          </button>
        </div>
      </form>

      <div className="gv-danger">
        <div>
          <b>Đổi link mời</b>
          <p>Link cũ hết hiệu lực ngay. Dùng khi lỡ gửi link cho người ngoài nhóm. Thành viên đang có không bị ảnh hưởng.</p>
        </div>
        <button
          className="pg-btn"
          disabled={!!busy}
          onClick={async () => {
            const r = await call('code', { action: 'reset-code' })
            if (r.ok && r.body.inviteCode) {
              onChange({ ...grove, inviteCode: r.body.inviteCode })
              showToast('Đã đổi link mời')
            }
          }}
        >
          {busy === 'code' && <Spinner />}
          Đổi link
        </button>
      </div>
      <div className="gv-danger">
        <div>
          <b>Xoá cây</b>
          <p>Mọi thành viên mất quyền vào cây và không còn đọc được điều ước trong đó.</p>
        </div>
        <button
          className="pg-btn gv-btn-danger"
          disabled={!!busy}
          onClick={async () => {
            if (!confirm(`Xoá cây "${grove.name}"? Không hoàn tác được.`)) return
            if ((await call('del', undefined, 'DELETE')).ok) onGone()
          }}
        >
          {busy === 'del' && <Spinner />}
          Xoá cây
        </button>
      </div>
      {err && <p className="pg-status err">{err}</p>}
    </section>
  )
}
