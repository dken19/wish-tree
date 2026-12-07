'use client'
import { useEffect, useRef, useState } from 'react'
import { useScene } from '@/store/useScene'
import { getIdToken, signInGoogle } from '@/lib/auth'
import { isFirebaseConfigured } from '@/lib/firebase.client'
import { MAX_STEPS, STEP_IDEAS, STEP_MAX, stepsDone, validateStepTexts, type JourneyStep } from '@/lib/journey'
import { formatWishTime } from '@/lib/wishMeta'
import Icon from './Icon'
import Spinner from './Spinner'

// Bản dev chưa có Firebase: bấm thử được (chỉ đổi trong bộ nhớ).
const DEMO = !isFirebaseConfigured && process.env.NODE_ENV !== 'production'

async function call(url: string, method: 'GET' | 'POST' | 'PATCH', body?: unknown) {
  const token = await getIdToken()
  return fetch(url, {
    method,
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  })
}

/**
 * HÀNH TRÌNH ĐIỀU ƯỚC ở trang chi tiết: các chặng (sợi chỉ đỏ nối các nút thắt) + nút "Đồng hành".
 * Chủ ước: tích chặng đã xong, sửa danh sách chặng; đủ chặng thì gợi ý đánh dấu "Đã đạt được" (onAchieve).
 * Người khác: đồng hành để nhận thông báo khi ước qua chặng / thành sự thật.
 */
export default function WishJourney({
  wishId,
  steps: initialSteps,
  followCount: initialCount,
  isOwner,
  achieved,
  disabled,
  onAchieve,
}: {
  wishId: string
  steps: JourneyStep[]
  followCount: number
  isOwner: boolean
  achieved: boolean
  /** ước mẫu (seed) -> chỉ xem */
  disabled?: boolean
  onAchieve?: () => void
}) {
  const user = useScene((s) => s.user)
  const showToast = useScene((s) => s.showToast)
  const [steps, setSteps] = useState(initialSteps)
  const [count, setCount] = useState(initialCount)
  const [following, setFollowing] = useState(false)
  const [busy, setBusy] = useState<string | null>(null)
  const [editing, setEditing] = useState<string[] | null>(null)
  const [err, setErr] = useState('')
  const lock = useRef(false)

  // số mới nhất + mình đã đồng hành chưa (trang là ISR nên số trong HTML có thể cũ vài phút)
  useEffect(() => {
    if (DEMO || disabled) return
    let alive = true
    call(`/api/wishes/${encodeURIComponent(wishId)}/journey`, 'GET')
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (!alive || !j) return
        if (Array.isArray(j.steps)) setSteps(j.steps)
        if (typeof j.followCount === 'number') setCount(j.followCount)
        setFollowing(j.following === true)
      })
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [wishId, user, disabled])

  const run = async (key: string, fn: () => Promise<void>) => {
    if (lock.current) return
    lock.current = true
    setBusy(key)
    try {
      await fn()
    } finally {
      lock.current = false
      setBusy(null)
    }
  }

  const toggleFollow = () => {
    if (disabled) return
    // chưa đăng nhập: mở popup NGAY trong cú bấm (Safari chặn popup sau await), xong thì đồng hành luôn
    const signing = !user && !DEMO ? signInGoogle() : null
    run('follow', async () => {
      if (signing) {
        try {
          await signing
        } catch {
          showToast('Đăng nhập chưa thành công, thử lại nhé')
          return
        }
      }
      const next = signing ? true : !following
      if (DEMO) {
        setFollowing(next)
        setCount((c) => Math.max(0, c + (next ? 1 : -1)))
        return
      }
      const r = await call(`/api/wishes/${encodeURIComponent(wishId)}/journey`, 'POST', { action: next ? 'follow' : 'unfollow' })
      const j = await r.json().catch(() => ({}))
      if (!r.ok) {
        showToast(j?.error ?? 'Chưa được, thử lại nhé')
        return
      }
      setFollowing(j.following === true)
      if (typeof j.followCount === 'number') setCount(j.followCount)
      if (j.following) showToast('Đã đồng hành. Bạn sẽ nhận tin khi điều ước qua từng chặng.')
    })
  }

  const toggleStep = (i: number) =>
    run(`step-${i}`, async () => {
      const done = !steps[i].done
      const prev = steps
      const next = steps.map((s, k) => (k === i ? { ...s, done, at: done ? Date.now() : 0 } : s))
      setSteps(next)
      if (DEMO) return
      const r = await call(`/api/wishes/${encodeURIComponent(wishId)}/journey`, 'PATCH', { toggle: { i, done } })
      const j = await r.json().catch(() => ({}))
      if (!r.ok) {
        setSteps(prev)
        showToast(j?.error ?? 'Chưa lưu được, thử lại nhé')
        return
      }
      if (Array.isArray(j.steps)) setSteps(j.steps)
      if (done && count > 0) showToast(`Đã báo ${count} người đồng hành`)
    })

  const saveEdit = () => {
    if (!editing) return
    const texts = editing.map((t) => t.trim()).filter(Boolean)
    const v = validateStepTexts(texts)
    if (!v.ok) {
      setErr(v.reason)
      return
    }
    run('save', async () => {
      if (DEMO) {
        setSteps(v.texts.map((t) => steps.find((s) => s.t === t) ?? { t, done: false, at: 0 }))
        setEditing(null)
        return
      }
      const r = await call(`/api/wishes/${encodeURIComponent(wishId)}/journey`, 'PATCH', { steps: v.texts })
      const j = await r.json().catch(() => ({}))
      if (!r.ok) {
        setErr(j?.error ?? 'Chưa lưu được, thử lại nhé')
        return
      }
      setSteps(Array.isArray(j.steps) ? j.steps : [])
      setEditing(null)
    })
  }

  const startEdit = () => {
    setErr('')
    setEditing(steps.length ? steps.map((s) => s.t) : [''])
  }

  const done = stepsDone(steps)
  const allDone = steps.length > 0 && done === steps.length
  const pct = steps.length ? Math.round((done / steps.length) * 100) : 0

  // người lạ + ước chưa có chặng: chỉ còn hàng đồng hành gọn
  const hasBody = steps.length > 0 || isOwner

  return (
    <section className="wj" aria-labelledby="wj-h">
      <div className="wj-head">
        <h2 id="wj-h">Hành trình</h2>
        {steps.length > 0 && (
          <span className="wj-count">
            {done}/{steps.length} chặng
          </span>
        )}
        {isOwner && !editing && !disabled && (
          <button className="wj-edit" onClick={startEdit}>
            <Icon name="pen" size={14} />
            {steps.length ? 'Sửa chặng' : 'Chia chặng'}
          </button>
        )}
      </div>

      {steps.length > 0 && !editing && (
        <div className="wj-bar" role="progressbar" aria-valuemin={0} aria-valuemax={steps.length} aria-valuenow={done} aria-label="Tiến độ hành trình">
          <i style={{ width: `${pct}%` }} />
        </div>
      )}

      {editing ? (
        <div className="wj-editor">
          <ol className="wj-inputs">
            {editing.map((t, i) => (
              <li key={i}>
                <span className="wj-knot" aria-hidden>
                  {i + 1}
                </span>
                <input
                  value={t}
                  maxLength={STEP_MAX}
                  placeholder={STEP_IDEAS[i] ?? 'Chặng tiếp theo'}
                  aria-label={`Chặng ${i + 1}`}
                  onChange={(e) => {
                    setErr('')
                    setEditing(editing.map((x, k) => (k === i ? e.target.value : x)))
                  }}
                />
                <button
                  className="wj-x"
                  aria-label={`Bỏ chặng ${i + 1}`}
                  onClick={() => setEditing(editing.filter((_, k) => k !== i))}
                >
                  <Icon name="x" size={15} />
                </button>
              </li>
            ))}
          </ol>
          {editing.length < MAX_STEPS && (
            <button className="wj-add" onClick={() => setEditing([...editing, ''])}>
              Thêm chặng
            </button>
          )}
          {err && <p className="wj-err">{err}</p>}
          <p className="wj-tip">
            Mỗi chặng là một việc nhỏ, làm xong thì tích. Tối đa {MAX_STEPS} chặng. Người đồng hành nhận tin mỗi khi bạn qua một chặng.
          </p>
          <div className="wj-actions">
            <button className="pg-btn primary" onClick={saveEdit} disabled={!!busy} aria-busy={busy === 'save'}>
              {busy === 'save' && <Spinner />}
              Lưu hành trình
            </button>
            <button className="pg-btn" onClick={() => setEditing(null)} disabled={!!busy}>
              Thôi
            </button>
          </div>
        </div>
      ) : steps.length > 0 ? (
        <ol className="wj-steps">
          {steps.map((s, i) => {
            const label = (
              <>
                <span className="wj-knot" aria-hidden>
                  {s.done ? <Icon name="check" size={14} /> : i + 1}
                </span>
                <span className="wj-text">
                  {s.t}
                  {s.done && s.at > 1 && <time dateTime={new Date(s.at).toISOString()}>Xong {formatWishTime(s.at)}</time>}
                </span>
              </>
            )
            return (
              <li key={`${i}-${s.t}`} className={s.done ? 'done' : undefined}>
                {isOwner && !disabled ? (
                  <button
                    className="wj-step"
                    role="checkbox"
                    aria-checked={s.done}
                    disabled={!!busy}
                    onClick={() => toggleStep(i)}
                  >
                    {label}
                  </button>
                ) : (
                  <span className="wj-step">{label}</span>
                )}
              </li>
            )
          })}
        </ol>
      ) : (
        hasBody && (
          <p className="wj-empty">
            Chia điều ước thành vài chặng nhỏ. Mỗi lần bạn tích xong một chặng, người đồng hành sẽ nhận được tin và cổ vũ bạn.
          </p>
        )
      )}

      {isOwner && allDone && !achieved && !editing && onAchieve && (
        <div className="wj-finish">
          <span>Bạn đã đi hết mọi chặng rồi.</span>
          <button className="pg-btn primary" onClick={onAchieve}>
            <Icon name="check" size={15} />
            Đánh dấu Đã đạt được
          </button>
        </div>
      )}

      <div className="wj-follow">
        {isOwner ? (
          <span className="wj-follow-n">
            <Icon name="users" size={16} />
            {count > 0 ? `${count.toLocaleString('vi-VN')} người đang đồng hành cùng bạn` : 'Chưa có ai đồng hành. Gửi link cho bạn bè nhé.'}
          </span>
        ) : (
          <>
            <button
              className={`wj-follow-btn${following ? ' on' : ''}`}
              aria-pressed={following}
              disabled={!!busy || disabled}
              onClick={toggleFollow}
            >
              {busy === 'follow' ? <Spinner /> : <Icon name={following ? 'check' : 'users'} size={16} />}
              {following ? 'Đang đồng hành' : 'Đồng hành'}
            </button>
            <span className="wj-follow-n">
              {count > 0 ? `${count.toLocaleString('vi-VN')} người đồng hành` : 'Hãy là người đồng hành đầu tiên'}
            </span>
          </>
        )}
      </div>
      {!isOwner && !achieved && (
        <p className="wj-tip">Đồng hành để nhận tin khi điều ước qua từng chặng và khi thành sự thật.</p>
      )}
    </section>
  )
}
