'use client'
import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useScene } from '@/store/useScene'
import PageShell from '@/components/ui/PageShell'
import Icon from '@/components/ui/Icon'
import {
  BODY_MAX,
  IMG_MAX,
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
import Spinner from '@/components/ui/Spinner'
import FormatBar, { applyFormat, formatKey } from '@/components/ui/FormatBar'
import RichText from '@/components/ui/RichText'
import { shrinkImage } from '@/lib/imageResize'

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
            {d.wishText.length}/{MAX_WISH_LEN}
          </i>
        </div>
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
  const sending = useRef(false)
  const [done, setDone] = useState(false)
  const [preview, setPreview] = useState(false)
  // ảnh đính kèm (KHÔNG lưu nháp: blob chỉ sống trong phiên) — thu nhỏ ở máy trước khi gửi
  const [imgs, setImgs] = useState<{ blob: Blob; url: string }[]>([])
  const [imgBusy, setImgBusy] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  const imgsRef = useRef(imgs)
  useEffect(() => {
    imgsRef.current = imgs
  }, [imgs])
  useEffect(() => () => imgsRef.current.forEach((x) => URL.revokeObjectURL(x.url)), [])
  async function pickImgs(list: FileList | null) {
    if (!list?.length) return
    const room = IMG_MAX - imgs.length
    const files = [...list].filter((f) => f.type.startsWith('image/')).slice(0, room)
    if (list.length > room) setErr(`Tối đa ${IMG_MAX} ảnh mỗi bài`)
    setImgBusy(true)
    try {
      const out: { blob: Blob; url: string }[] = []
      for (const f of files) {
        try {
          const blob = await shrinkImage(f, { max: 1600 })
          out.push({ blob, url: URL.createObjectURL(blob) })
        } catch {
          setErr('Có ảnh không đọc được, thử ảnh khác nhé')
        }
      }
      setImgs((x) => [...x, ...out].slice(0, IMG_MAX))
    } finally {
      setImgBusy(false)
      if (fileRef.current) fileRef.current.value = ''
    }
  }
  const dropImg = (i: number) =>
    setImgs((x) => {
      URL.revokeObjectURL(x[i].url)
      return x.filter((_, j) => j !== i)
    })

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
    // khoá đồng bộ (ref) — state `busy` chỉ có hiệu lực sau lần render kế, chạm nhanh 2 lần vẫn lọt
    if (sending.current) return
    sending.current = true
    setBusy(true)
    setErr('')
    const fail = (msg: string) => {
      setErr(msg)
      sending.current = false
      setBusy(false)
    }
    try {
      let wishId = d.wishMode === 'pick' ? d.wishId : ''
      if (d.wishMode === 'new') {
        // treo ước mới lên cây trước (người đăng nhập -> đăng ngay), rồi gắn vào bài
        const wr = await authed('/api/wishes', {
          method: 'POST',
          body: JSON.stringify({ text: d.wishText.trim(), theme: d.wishTheme }),
        })
        const wb = await wr.json().catch(() => ({}))
        if (!wr.ok) return fail(wb.error ?? 'Treo điều ước chưa được, thử lại nhé')
        wishId = String(wb.id)
        // đăng bài lỗi thì lần bấm sau dùng lại tờ ước vừa treo (không tạo trùng)
        setD((x) => ({ ...x, wishMode: 'pick', wishId, wishText: '' }))
        setMyWishes((m) => [{ id: wishId, no: wb.no, text: d.wishText.trim(), theme: d.wishTheme, status: wb.status }, ...(m ?? [])])
      }
      let payload: string | FormData = JSON.stringify({ title, body, topic: d.topic, anon: d.anon, wishId: wishId || undefined })
      if (imgs.length) {
        const fd = new FormData()
        fd.set('title', title)
        fd.set('body', body)
        fd.set('topic', d.topic)
        if (d.anon) fd.set('anon', '1')
        if (wishId) fd.set('wishId', wishId)
        imgs.forEach((x, i) => fd.append('images', x.blob, `anh-${i}.${x.blob.type === 'image/webp' ? 'webp' : 'jpg'}`))
        payload = fd
      }
      const r = await authed('/api/forum', { method: 'POST', body: payload })
      const b = await r.json().catch(() => ({}))
      if (!r.ok) return fail(b.error ?? 'Đăng chưa được, thử lại nhé')
      try {
        localStorage.removeItem(DRAFT_KEY)
      } catch {}
      markSeen(b.id, 0)
      // vừa nhận huy hiệu Người Mở Lời -> trang bài hiện lời chúc mừng.
      // GIỮ nút khoá ("Đã đăng, đang mở bài…") tới khi chuyển trang: trang bài mới dựng lần đầu mất vài giây,
      // mở khoá sớm thì người dùng tưởng chưa đăng và bấm lại -> bài trùng (đã xảy ra 30/11/2026).
      setDone(true)
      router.push(b.awarded ? `${postPath(b.no)}?huy-hieu=1` : postPath(b.no))
      return
    } catch {
      fail('Mất kết nối, bài vẫn được lưu nháp trên máy bạn')
    }
  }

  return (
    <PageShell title="Viết bài tâm sự" clock={false} backLabel={`Về ${FORUM_NAME}`} backHref={FORUM_PATH}>
      {/* đang gửi: khoá cả form (không sửa / không bấm lại) tới khi lưu xong */}
      <div className="fr-compose" aria-busy={busy} inert={busy ? true : undefined}>
        <p className="fr-hint">
          Viết thoải mái, không cần hay, bài tự lưu nháp trên máy bạn. Đừng ghi số điện thoại, địa chỉ hay tên thật
          của người khác nhé.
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

        <div className="fr-field">
          <span>
            Ảnh <i className="fr-opt">(tuỳ chọn, tối đa {IMG_MAX})</i>
          </span>
          <div className="fr-imgs">
            {imgs.map((x, i) => (
              <div className="img-pick-prev" key={x.url}>
                {/* eslint-disable-next-line @next/next/no-img-element -- ảnh xem trước cục bộ (blob:) */}
                <img src={x.url} alt={`Ảnh ${i + 1} sẽ đính kèm`} />
                <button type="button" className="img-pick-x" aria-label={`Bỏ ảnh ${i + 1}`} onClick={() => dropImg(i)}>
                  <Icon name="x" size={12} />
                </button>
              </div>
            ))}
            {imgs.length < IMG_MAX && (
              <button type="button" className="img-pick-btn" disabled={imgBusy} onClick={() => fileRef.current?.click()}>
                <Icon name="camera" size={18} />
                {imgBusy ? 'Đang thu nhỏ…' : 'Thêm ảnh'}
              </button>
            )}
            <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={(e) => pickImgs(e.target.files)} />
          </div>
        </div>

        <WishLinker d={d} set={set} myWishes={myWishes} loggedIn={!!user} />

        <label className="fr-check">
          <input type="checkbox" checked={d.anon} onChange={(e) => set({ anon: e.target.checked })} />
          <span>
            <b>Đăng ẩn danh</b>
            <i>Mọi người không thấy tên và ảnh đại diện của bạn. Bạn vẫn quản lí bài ở “Bài của tôi”.</i>
          </span>
        </label>
        {/* lưu ý ẩn danh gom 1 chỗ, chỉ hiện điều liên quan tới bài đang viết */}
        {d.anon && (imgs.length > 0 || d.wishMode !== 'none') && (
          <p className="wt-err fr-anon-note">
            {imgs.length > 0 && 'Ảnh đính kèm vẫn hiện, đừng dùng ảnh có mặt bạn hay giấy tờ. '}
            {d.wishMode !== 'none' && 'Tờ ước mang tên bạn, gắn vào có thể khiến người khác đoán ra bạn.'}
          </p>
        )}

        {pioneersLeft !== null && pioneersLeft > 0 && (
          <p className="fr-badge-hint">
            Bài đầu tiên của bạn sẽ nhận huy hiệu <Badge k="mo-loi" /> (còn {pioneersLeft} suất).
          </p>
        )}

        {err && <p className="wt-err">{err}</p>}

        <div className="fr-actions">
          {user ? (
            <button className="pg-btn primary" disabled={busy} aria-busy={busy} onClick={submit}>
              {busy ? <Spinner /> : <Icon name="check" size={16} />}
              {done ? 'Đã đăng, đang mở bài…' : busy ? 'Đang đăng…' : d.anon ? 'Đăng ẩn danh' : `Đăng với tên ${user.name}`}
            </button>
          ) : (
            <>
              <span className="wt-note">Đăng nhập để đăng bài.</span>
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
