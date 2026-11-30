'use client'
import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useScene } from '@/store/useScene'
import PageShell from '@/components/ui/PageShell'
import Icon from '@/components/ui/Icon'
import {
  BODY_MAX,
  DRAFT_KEY,
  FORUM_NAME,
  FORUM_PATH,
  TITLE_MAX,
  TOPICS,
  TOPIC_KEYS,
  cleanBody,
  cleanTitle,
  isTopicKey,
  markSeen,
  postPath,
  validatePost,
  type TopicKey,
} from '@/lib/forum'
import { THEMES, THEME_KEYS, isThemeKey, type ThemeKey } from '@/lib/themes'
import { MAX_WISH_LEN, validateWish } from '@/lib/profanity'
import { formatNo } from '@/lib/wishMeta'
import { GoogleButton, authed } from '../shared'
import Badge from '@/components/ui/Badge'
import FormatBar, { applyFormat, formatKey } from '@/components/ui/FormatBar'
import RichText from '@/components/ui/RichText'

/** Gắn điều ước (tuỳ chọn): none / chọn ước công khai của mình / viết ước mới (đăng lên cây khi đăng bài). */
type WishMode = 'none' | 'pick' | 'new'
type Draft = {
  title: string
  body: string
  topic: TopicKey
  anon: boolean
  wishMode: WishMode
  wishId: string
  wishText: string
  wishTheme: ThemeKey
}
type MyWish = { id: string; no: number | null; text: string; theme: string; status: string }
const EMPTY: Draft = {
  title: '',
  body: '',
  topic: 'tam-su',
  anon: false,
  wishMode: 'none',
  wishId: '',
  wishText: '',
  wishTheme: 'tam',
}

/** Khối "Gắn một điều ước": tâm sự xong thì ước. */
function WishLinker({
  d,
  set,
  myWishes,
  loggedIn,
}: {
  d: Draft
  set: (p: Partial<Draft>) => void
  myWishes: MyWish[] | null
  loggedIn: boolean
}) {
  const usable = (myWishes ?? []).filter((w) => w.status === 'approved' && w.no)
  return (
    <div className="fr-field fr-wish">
      <span>Gắn một điều ước (tuỳ chọn)</span>
      <i className="fr-sub">Kể xong rồi ước: bài sẽ hiện kèm tờ ước, ai đọc cũng có thể ghé cây chúc bạn.</i>
      <div className="pg-chips" role="group" aria-label="Gắn điều ước">
        <button type="button" className="pg-chip" aria-pressed={d.wishMode === 'none'} onClick={() => set({ wishMode: 'none' })}>
          Không gắn
        </button>
        <button type="button" className="pg-chip" aria-pressed={d.wishMode === 'pick'} onClick={() => set({ wishMode: 'pick' })}>
          <Icon name="list" size={15} />
          Chọn ước của tôi
        </button>
        <button type="button" className="pg-chip" aria-pressed={d.wishMode === 'new'} onClick={() => set({ wishMode: 'new' })}>
          <Icon name="pen" size={15} />
          Viết ước mới
        </button>
      </div>

      {d.wishMode === 'pick' &&
        (!loggedIn ? (
          <p className="wt-note">Đăng nhập để chọn từ những điều ước bạn đã treo.</p>
        ) : myWishes === null ? (
          <p className="wt-note">Đang tìm điều ước của bạn…</p>
        ) : usable.length === 0 ? (
          <p className="wt-note">
            Bạn chưa có điều ước công khai nào trên cây.{' '}
            <button type="button" className="pg-act" onClick={() => set({ wishMode: 'new' })}>
              Viết ước mới
            </button>
          </p>
        ) : (
          <ul className="fr-wish-list" role="radiogroup" aria-label="Điều ước của tôi">
            {usable.map((w) => {
              const th = isThemeKey(w.theme) ? THEMES[w.theme] : null
              return (
                <li key={w.id}>
                  <label className={d.wishId === w.id ? 'on' : undefined}>
                    <input
                      type="radio"
                      name="wish"
                      checked={d.wishId === w.id}
                      onChange={() => set({ wishId: w.id })}
                    />
                    <b>{formatNo(w.no)}</b>
                    <span>{w.text}</span>
                    {th && <i className="pg-dot" style={{ background: th.color }} title={th.label} />}
                  </label>
                </li>
              )
            })}
          </ul>
        ))}

      {d.wishMode === 'new' && (
        <div className="fr-wish-new">
          <div className="pg-chips" role="group" aria-label="Chủ đề điều ước">
            {THEME_KEYS.map((k) => (
              <button
                key={k}
                type="button"
                className="pg-chip"
                aria-pressed={d.wishTheme === k}
                onClick={() => set({ wishTheme: k })}
              >
                <i className="pg-dot" style={{ background: THEMES[k].color }} />
                {THEMES[k].label}
              </button>
            ))}
          </div>
          <input
            value={d.wishText}
            maxLength={MAX_WISH_LEN}
            placeholder="Mong rằng…"
            onChange={(e) => set({ wishText: e.target.value })}
            aria-label="Lời ước"
          />
          <i className="fr-count">
            {d.wishText.length}/{MAX_WISH_LEN} · ước sẽ được treo lên cây cùng lúc đăng bài
          </i>
        </div>
      )}

      {d.anon && d.wishMode !== 'none' && (
        <p className="wt-err">
          Lưu ý: tờ ước mang tên bạn, nên gắn vào bài ẩn danh có thể làm người khác đoán ra bạn.
        </p>
      )}
    </div>
  )
}

export default function ComposeView() {
  const router = useRouter()
  const user = useScene((s) => s.user)
  const [d, setD] = useState<Draft>(EMPTY)
  const [myWishes, setMyWishes] = useState<MyWish[] | null>(null)
  const [pioneersLeft, setPioneersLeft] = useState<number | null>(null)
  useEffect(() => {
    fetch('/api/forum/count')
      .then((r) => r.json())
      .then((b) => setPioneersLeft(typeof b.pioneersLeft === 'number' ? b.pioneersLeft : null))
      .catch(() => {})
  }, [])
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const loaded = useRef(false)
  const bodyRef = useRef<HTMLTextAreaElement>(null)
  const [preview, setPreview] = useState(false)

  // Bài dài dễ mất -> nháp tự lưu localStorage (cả khi chưa đăng nhập: viết trước, đăng nhập sau).
  useEffect(() => {
    // Đến từ khung viết điều ước ("Kể câu chuyện trước rồi hãy ước"): ?uoc=1&cd=<chủ đề>&loi=<lời ước>
    // -> GHI vào nháp (bật "Viết ước mới" + lời ước, giữ bài đang viết) rồi mới nạp nháp bên dưới.
    // Ghi vào localStorage trước (không setState) để StrictMode chạy effect 2 lần vẫn đúng.
    try {
      const q = new URLSearchParams(location.search)
      if (q.get('uoc') === '1') {
        const prev = JSON.parse(localStorage.getItem(DRAFT_KEY) || 'null') as Partial<Draft> | null
        const loi = (q.get('loi') ?? '').slice(0, MAX_WISH_LEN)
        const cd = q.get('cd')
        localStorage.setItem(
          DRAFT_KEY,
          JSON.stringify({
            ...EMPTY,
            ...(prev ?? {}),
            wishMode: 'new',
            wishText: loi || prev?.wishText || '',
            wishTheme: isThemeKey(cd) ? cd : (prev?.wishTheme ?? EMPTY.wishTheme),
          })
        )
        history.replaceState(null, '', location.pathname)
      }
    } catch {}
    try {
      const raw = JSON.parse(localStorage.getItem(DRAFT_KEY) || 'null') as Partial<Draft> | null
      if (raw)
        // eslint-disable-next-line react-hooks/set-state-in-effect -- nạp nháp 1 lần sau hydrate (localStorage chỉ có ở client)
        setD({
          ...EMPTY,
          title: String(raw.title ?? ''),
          body: String(raw.body ?? ''),
          topic: isTopicKey(raw.topic) ? raw.topic : 'tam-su',
          anon: raw.anon === true,
          wishMode: raw.wishMode === 'pick' || raw.wishMode === 'new' ? raw.wishMode : 'none',
          wishId: String(raw.wishId ?? ''),
          wishText: String(raw.wishText ?? ''),
          wishTheme: isThemeKey(raw.wishTheme) ? raw.wishTheme : 'tam',
        })
    } catch {}
    loaded.current = true
  }, [])
  useEffect(() => {
    if (!loaded.current) return
    const t = setTimeout(() => {
      try {
        localStorage.setItem(DRAFT_KEY, JSON.stringify(d))
      } catch {}
    }, 400)
    return () => clearTimeout(t)
  }, [d])

  // điều ước của mình (để chọn gắn vào bài)
  useEffect(() => {
    if (!user) return
    let alive = true
    authed('/api/me/wishes')
      .then((r) => r.json())
      .then((b) => alive && setMyWishes(Array.isArray(b.items) ? b.items : []))
      .catch(() => alive && setMyWishes([]))
    return () => {
      alive = false
    }
  }, [user])

  const set = (p: Partial<Draft>) => setD((x) => ({ ...x, ...p }))

  async function submit() {
    const title = cleanTitle(d.title)
    const body = cleanBody(d.body)
    const v = validatePost(title, body)
    if (!v.ok) return setErr(v.reason)
    if (d.wishMode === 'pick' && !d.wishId) return setErr('Chọn một điều ước để gắn, hoặc bấm "Không gắn"')
    if (d.wishMode === 'new') {
      const wv = validateWish(d.wishText.trim())
      if (!wv.ok) return setErr(wv.reason)
    }
    setBusy(true)
    setErr('')
    try {
      let wishId = d.wishMode === 'pick' ? d.wishId : ''
      if (d.wishMode === 'new') {
        // treo ước mới lên cây trước (người đăng nhập -> đăng ngay), rồi gắn vào bài
        const wr = await authed('/api/wishes', {
          method: 'POST',
          body: JSON.stringify({ text: d.wishText.trim(), theme: d.wishTheme }),
        })
        const wb = await wr.json().catch(() => ({}))
        if (!wr.ok) return setErr(wb.error ?? 'Treo điều ước chưa được, thử lại nhé')
        wishId = String(wb.id)
        // đăng bài lỗi thì lần bấm sau dùng lại tờ ước vừa treo (không tạo trùng)
        setD((x) => ({ ...x, wishMode: 'pick', wishId, wishText: '' }))
        setMyWishes((m) => [{ id: wishId, no: wb.no, text: d.wishText.trim(), theme: d.wishTheme, status: wb.status }, ...(m ?? [])])
      }
      const r = await authed('/api/forum', {
        method: 'POST',
        body: JSON.stringify({ title, body, topic: d.topic, anon: d.anon, wishId: wishId || undefined }),
      })
      const b = await r.json().catch(() => ({}))
      if (!r.ok) return setErr(b.error ?? 'Đăng chưa được, thử lại nhé')
      try {
        localStorage.removeItem(DRAFT_KEY)
      } catch {}
      markSeen(b.id, 0)
      // vừa nhận huy hiệu Người Mở Lời -> trang bài hiện lời chúc mừng
      router.push(b.awarded ? `${postPath(b.no)}?huy-hieu=1` : postPath(b.no))
    } catch {
      setErr('Mất kết nối, bài vẫn được lưu nháp trên máy bạn')
    } finally {
      setBusy(false)
    }
  }

  return (
    <PageShell title="Viết bài tâm sự" clock={false} backLabel={`Về ${FORUM_NAME}`} backHref={FORUM_PATH}>
      <div className="fr-compose">
        <p className="fr-hint">
          Viết thoải mái, không cần hay. Bài được lưu nháp tự động trên máy bạn. Đừng ghi số điện thoại, địa chỉ
          hay tên thật của người khác nhé.
        </p>

        <label className="fr-field">
          <span>Tiêu đề</span>
          <input
            value={d.title}
            maxLength={TITLE_MAX}
            placeholder="Ví dụ: Năm cuối cấp, mình thấy mệt quá"
            onChange={(e) => set({ title: e.target.value })}
          />
        </label>

        <div className="fr-field">
          <span>Chủ đề</span>
          <div className="pg-chips" role="group" aria-label="Chủ đề">
            {TOPIC_KEYS.map((k) => (
              <button
                key={k}
                type="button"
                className="pg-chip"
                aria-pressed={d.topic === k}
                onClick={() => set({ topic: k })}
              >
                <i className="pg-dot" style={{ background: TOPICS[k].color }} />
                {TOPICS[k].label}
              </button>
            ))}
          </div>
        </div>

        <div className="fr-field">
          <span className="fr-field-head">
            <label htmlFor="fr-body">Câu chuyện của bạn</label>
            <button type="button" className="fmt-preview" aria-pressed={preview} onClick={() => setPreview((v) => !v)}>
              {preview ? 'Tiếp tục viết' : 'Xem trước'}
            </button>
          </span>
          {preview ? (
            <div className="fr-post-body fmt-previewbox">
              {d.body.trim() ? <RichText text={d.body} /> : <p className="fmt-empty">Chưa có chữ nào.</p>}
            </div>
          ) : (
            <>
              <FormatBar target={bodyRef} max={BODY_MAX} onChange={(body) => set({ body })} />
              <textarea
                id="fr-body"
                ref={bodyRef}
                value={d.body}
                maxLength={BODY_MAX}
                rows={12}
                placeholder="Chuyện là…"
                onChange={(e) => set({ body: e.target.value })}
                onKeyDown={(e) => {
                  const k = formatKey(e)
                  if (!k) return
                  e.preventDefault()
                  const v = applyFormat(e.currentTarget, k, BODY_MAX)
                  if (v !== null) set({ body: v })
                }}
              />
            </>
          )}
          <i className="fr-count">
            {d.body.length.toLocaleString('vi-VN')}/{BODY_MAX.toLocaleString('vi-VN')}
          </i>
        </div>

        <WishLinker d={d} set={set} myWishes={myWishes} loggedIn={!!user} />

        <label className="fr-check">
          <input type="checkbox" checked={d.anon} onChange={(e) => set({ anon: e.target.checked })} />
          <span>
            <b>Đăng ẩn danh</b>
            <i>Mọi người không thấy tên và ảnh của bạn. Bạn vẫn quản lí được bài ở “Bài của tôi”.</i>
          </span>
        </label>

        {pioneersLeft !== null && pioneersLeft > 0 && (
          <p className="fr-badge-hint">
            Bài đầu tiên của bạn sẽ nhận huy hiệu <Badge k="mo-loi" /> (còn {pioneersLeft} suất).
          </p>
        )}

        {err && <p className="wt-err">{err}</p>}

        <div className="fr-actions">
          {user ? (
            <button className="pg-btn primary" disabled={busy} onClick={submit}>
              <Icon name="check" size={16} />
              {busy ? 'Đang đăng…' : d.anon ? 'Đăng ẩn danh' : `Đăng với tên ${user.name}`}
            </button>
          ) : (
            <>
              <span className="wt-note">Đăng nhập để đăng bài (nháp vẫn được giữ).</span>
              <GoogleButton />
            </>
          )}
          <button className="pg-btn ghost" onClick={() => router.push(FORUM_PATH)}>
            Để sau
          </button>
        </div>
      </div>
    </PageShell>
  )
}
