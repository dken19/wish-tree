'use client'
import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import PageShell from '@/components/ui/PageShell'
import Icon from '@/components/ui/Icon'
import Spinner from '@/components/ui/Spinner'
import ReactionIcon from '@/components/ui/ReactionIcon'
import { THEMES, THEME_KEYS, isThemeKey, type ThemeKey } from '@/lib/themes'
import { validateWish } from '@/lib/profanity'
import { GROVE_LIMITS, GROVE_PATH, groveInviteUrl, type GroveDetail, type GrovePreview, type GroveWish } from '@/lib/grove'
import { splitWishTime } from '@/lib/wishMeta'
import { useScene } from '@/store/useScene'
import { Avatar, DEMO, GroveTree, LoginCard, api, copyText, demoDetail, useAuthGate } from '../shared'

type Tab = 'uoc' | 'nguoi' | 'cai-dat'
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

  return (
    <PageShell title={title} lead={lead} clock={false} backHref={GROVE_PATH} backLabel="Cây của tôi">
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
      {user && state.kind === 'loading' && <p className="pg-status">Đang tải cây…</p>}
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
        <Member grove={state.grove} onChange={(g) => setState({ kind: 'member', grove: g })} onGone={() => router.push(GROVE_PATH)} />
      )}
    </PageShell>
  )
}

function JoinCard({ preview, code, onJoined }: { preview: GrovePreview; code: string; onJoined: () => void }) {
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  return (
    <div className="gv-join">
      <GroveTree wishes={[]} />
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

function Member({ grove, onChange, onGone }: { grove: GroveDetail; onChange: (g: GroveDetail) => void; onGone: () => void }) {
  const [tab, setTab] = useState<Tab>('uoc')
  const owner = grove.role === 'owner'
  return (
    <>
      <div className="gv-bar">
        <span className="gv-stat">
          <Icon name="users" size={15} />
          {grove.memberCount} thành viên
        </span>
        <span className="gv-stat">{grove.wishCount} điều ước</span>
        <span className="gv-stat gv-private">
          <Icon name="lock" size={14} />
          Cây kín
        </span>
      </div>
      <div className="pg-chips gv-tabs" role="group" aria-label="Mục trong cây">
        {(
          [
            ['uoc', 'Điều ước'],
            ['nguoi', 'Thành viên · Mời'],
            ...(owner ? [['cai-dat', 'Cài đặt']] : []),
          ] as [Tab, string][]
        ).map(([k, label]) => (
          <button key={k} className="pg-chip" aria-pressed={tab === k} onClick={() => setTab(k)}>
            {label}
          </button>
        ))}
      </div>
      {tab === 'uoc' && <Wishes grove={grove} onChange={onChange} onInvite={() => setTab('nguoi')} />}
      {tab === 'nguoi' && <People grove={grove} onChange={onChange} onGone={onGone} />}
      {tab === 'cai-dat' && owner && <Settings grove={grove} onChange={onChange} onGone={onGone} />}
    </>
  )
}

function Wishes({ grove, onChange, onInvite }: { grove: GroveDetail; onChange: (g: GroveDetail) => void; onInvite: () => void }) {
  const showToast = useScene((s) => s.showToast)
  const [text, setText] = useState('')
  const [theme, setTheme] = useState<ThemeKey>('mo')
  const [busy, setBusy] = useState<string | null>(null)
  const [err, setErr] = useState('')
  const [active, setActive] = useState<string | null>(null)
  const lock = useRef(false)

  const pick = (wid: string) => {
    setActive(wid)
    document.getElementById(`gw-${wid}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }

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
        <GroveTree wishes={grove.wishes} onPick={pick} active={active} />
        {grove.wishes.length === 0 && <p className="gv-stage-empty">Cây còn trống. Treo tờ ước đầu tiên của nhóm nhé.</p>}
      </div>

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
        </div>
      </form>

      {grove.memberCount < 2 && (
        <button className="gv-nudge" onClick={onInvite}>
          <Icon name="users" size={18} />
          Cây mới có mình bạn. Mời cả nhóm vào để cùng treo ước.
        </button>
      )}

      {grove.wishes.length > 0 && (
        <ol className="wl gv-wishes">
          {grove.wishes.map((w) => {
            const [fullDay, time] = splitWishTime(w.createdAt)
            // năm nay thì bỏ năm cho cuống vé gọn (06/12 thay vì 06/12/2026)
            const day = fullDay.endsWith(`/${new Date().getFullYear()}`) ? fullDay.slice(0, -5) : fullDay
            const t = isThemeKey(w.theme) ? THEMES[w.theme] : null
            return (
              <li
                key={w.id}
                id={`gw-${w.id}`}
                className={`tk gv-wish${active === w.id ? ' is-active' : ''}`}
                style={{ '--tk-c': t?.color } as React.CSSProperties}
              >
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
                    {t && <span className="tk-theme">{t.label}</span>}
                  </div>
                  <div className="gv-wish-act">
                    <button className={`gv-heart${w.hearted ? ' on' : ''}`} aria-pressed={w.hearted} onClick={() => heart(w)}>
                      <ReactionIcon kind="heart" size={17} />
                      {w.hearts > 0 ? w.hearts : 'Thương'}
                    </button>
                    {(w.mine || grove.role === 'owner') && (
                      <button className="pg-act" onClick={() => remove(w)} disabled={busy === w.id}>
                        <Icon name="x" size={15} />
                        Gỡ
                      </button>
                    )}
                  </div>
                </div>
              </li>
            )
          })}
        </ol>
      )}
    </>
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
