'use client'
import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import PageShell from '@/components/ui/PageShell'
import Icon from '@/components/ui/Icon'
import Spinner from '@/components/ui/Spinner'
import { GROVE_LIMITS, grovePath, type GroveInvite, type GroveSummary } from '@/lib/grove'
import { formatWishTime } from '@/lib/wishMeta'
import { DEMO, DEMO_GROVES, DEMO_INVITES, LoginCard, api, useAuthGate } from './shared'
import UserCode from './UserCode'
import { CardGridSkeleton } from '@/components/ui/Skeleton'

/** /cay-cua-toi: lời mời đang chờ + mã của mình + các cây mình ở trong + trồng cây mới. */
export default function GrovesView() {
  const router = useRouter()
  const { user, ready } = useAuthGate()
  const [groves, setGroves] = useState<GroveSummary[] | null>(DEMO ? DEMO_GROVES : null)
  const [invites, setInvites] = useState<GroveInvite[]>(DEMO ? DEMO_INVITES : [])
  const [error, setError] = useState('')
  const [creating, setCreating] = useState(false)
  const [name, setName] = useState('')
  const [desc, setDesc] = useState('')
  const [busy, setBusy] = useState<string | null>(null)
  const lock = useRef(false)

  useEffect(() => {
    if (DEMO || !user) return
    let alive = true
    api<{ groves: GroveSummary[]; invites: GroveInvite[] }>('/api/groves')
      .then(({ ok, body }) => {
        if (!alive) return
        if (ok) {
          setGroves(body.groves ?? [])
          setInvites(body.invites ?? [])
        } else setError(body.error ?? 'Không tải được cây của bạn, thử lại nhé')
      })
      .catch(() => alive && setError('Không tải được cây của bạn, thử lại nhé'))
    return () => {
      alive = false
    }
  }, [user])

  const guard = async (key: string, fn: () => Promise<void>) => {
    if (lock.current) return
    lock.current = true
    setBusy(key)
    setError('')
    try {
      await fn()
    } catch {
      setError('Mạng chập chờn, thử lại nhé')
    } finally {
      lock.current = false
      setBusy(null)
    }
  }

  const create = () =>
    guard('create', async () => {
      if (DEMO) {
        router.push(grovePath('demo-12a1'))
        return
      }
      const { ok, body } = await api<{ id: string }>('/api/groves', { method: 'POST', body: { name, desc } })
      if (!ok) {
        setError(body.error ?? 'Chưa trồng được cây, thử lại nhé')
        return
      }
      // giữ khoá tới lúc chuyển trang (tránh bấm 2 lần tạo 2 cây)
      lock.current = true
      router.push(grovePath(body.id))
    })

  const answer = (inv: GroveInvite, accept: boolean) =>
    guard(inv.id, async () => {
      if (DEMO) {
        setInvites((l) => l.filter((x) => x.id !== inv.id))
        return
      }
      const { ok, body } = await api<{ id?: string }>(`/api/groves/invites/${encodeURIComponent(inv.id)}`, { method: 'POST', body: { accept } })
      setInvites((l) => l.filter((x) => x.id !== inv.id))
      if (!ok) {
        setError(body.error ?? 'Lời mời không còn nữa')
        return
      }
      if (accept) router.push(grovePath(inv.groveId))
    })

  return (
    <PageShell
      title="Cây của tôi"
      lead="Cây ước riêng cho nhóm của bạn: lớp học, gia đình, hội bạn, công ty. Chỉ người trong cây mới đọc được điều ước treo trên đó."
      clock={false}
    >
      {!ready && <p className="pg-status">Đang kiểm tra đăng nhập…</p>}
      {ready && !user && <LoginCard text="Đăng nhập để trồng cây cho nhóm của bạn, hoặc vào cây bạn bè đã mời." />}

      {user && (
        <>
          {error && <p className="pg-status err">{error}</p>}

          {invites.length > 0 && (
            <section className="gv-sec" aria-labelledby="gv-inv-h">
              <h2 id="gv-inv-h" className="gv-h">
                Lời mời đang chờ
              </h2>
              <ul className="gv-invites">
                {invites.map((inv) => (
                  <li key={inv.id} className="gv-invite">
                    <div>
                      <b>{inv.groveName}</b>
                      <span>
                        {inv.fromName} mời bạn · {formatWishTime(inv.createdAt)}
                      </span>
                    </div>
                    <div className="gv-invite-act">
                      <button className="pg-btn primary" disabled={!!busy} onClick={() => answer(inv, true)}>
                        {busy === inv.id && <Spinner />}
                        Vào cây
                      </button>
                      <button className="pg-btn" disabled={!!busy} onClick={() => answer(inv, false)}>
                        Từ chối
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="gv-sec" aria-labelledby="gv-list-h">
            <div className="gv-sec-head">
              <h2 id="gv-list-h" className="gv-h">
                Cây bạn đang ở
              </h2>
              {!creating && (
                <button className="pg-btn primary" onClick={() => setCreating(true)}>
                  <Icon name="tree" size={17} />
                  Trồng cây mới
                </button>
              )}
            </div>

            {creating && (
              <form
                className="gv-form"
                onSubmit={(e) => {
                  e.preventDefault()
                  create()
                }}
              >
                <label>
                  <span>Tên cây</span>
                  <input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    maxLength={GROVE_LIMITS.nameMax}
                    placeholder="Lớp 12A1, Nhà mình, Team Sales…"
                    autoFocus
                    required
                  />
                </label>
                <label>
                  <span>
                    Lời giới thiệu <small>(không bắt buộc)</small>
                  </span>
                  <input value={desc} onChange={(e) => setDesc(e.target.value)} maxLength={GROVE_LIMITS.descMax} placeholder="Cùng ước trước kỳ thi tốt nghiệp" />
                </label>
                <p className="gv-note">Trồng xong, bạn gửi link mời hoặc mời bằng email, mã người dùng. Cây này không hiện ở đâu khác.</p>
                <div className="gv-actions">
                  <button className="pg-btn primary" type="submit" disabled={!!busy} aria-busy={busy === 'create'}>
                    {busy === 'create' && <Spinner />}
                    Trồng cây
                  </button>
                  <button className="pg-btn" type="button" onClick={() => setCreating(false)} disabled={!!busy}>
                    Thôi
                  </button>
                </div>
              </form>
            )}

            {groves === null && !error && <CardGridSkeleton count={2} />}
            {groves && groves.length === 0 && !creating && (
              <p className="gv-empty">Bạn chưa ở cây nào. Trồng một cây rồi mời cả nhóm vào, hoặc xin bạn bè gửi link mời.</p>
            )}
            {groves && groves.length > 0 && (
              <ul className="gv-grid">
                {groves.map((g) => (
                  <li key={g.id}>
                    <Link className="gv-card" href={grovePath(g.id)}>
                      <span className="gv-card-ic" aria-hidden>
                        <Icon name="tree" size={22} />
                      </span>
                      <span className="gv-card-main">
                        <b>{g.name}</b>
                        {g.desc && <span className="gv-card-desc">{g.desc}</span>}
                        <span className="gv-card-meta">
                          <span>
                            <Icon name="users" size={14} />
                            {g.memberCount} người
                          </span>
                          <span>{g.wishCount} điều ước</span>
                          {g.role === 'owner' && <span className="gv-role">Chủ cây</span>}
                        </span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <UserCode />
        </>
      )}
    </PageShell>
  )
}
