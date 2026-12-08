'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import AuthBridge from '@/components/AuthBridge'
import { PageSky } from '@/components/ui/PageShell'
import Icon from '@/components/ui/Icon'
import ThemeMark from '@/components/ui/ThemeMark'
import Sparkles from '@/components/ui/Sparkles'
import WishPhoto from '@/components/ui/WishPhoto'
import WishFrame from '@/components/ui/WishFrame'
import WishJourney from '@/components/ui/WishJourney'
import { DEFAULT_FRAME, WISH_FRAMES, WISH_FRAME_KEYS, isWishFrame, type WishFrameKey } from '@/lib/wishFrames'
import WishThread, { ReportButton } from '@/components/ui/WishThread'
import ShareMenu from '@/components/ui/ShareMenu'
import Reactions, { useMyReactions } from '@/components/ui/Reactions'
import { useScene } from '@/store/useScene'
import { getIdToken } from '@/lib/auth'
import { isFirebaseConfigured } from '@/lib/firebase.client'
import { THEMES, isThemeKey } from '@/lib/themes'
import { PROGRESS_LABEL, formatNo, formatWishTime, privateWishPath, type WishProgress, type WishVisibility } from '@/lib/wishMeta'
import { DEFAULT_SKIN, PLAIN_SKIN, WISH_SKINS, WISH_SKIN_KEYS, isWishSkin, skinVars, type WishSkinKey } from '@/lib/wishSkins'
import type { PublicWish } from '@/lib/wishServer'
import type { WishLite, WishMore } from '@/lib/wishDetail'

// Bản dev chưa có Firebase: ai cũng "xem thử" đổi giao diện của tờ mẫu có tên (chỉ trong bộ nhớ).
const DEMO = !isFirebaseConfigured && process.env.NODE_ENV !== 'production'

type Own = {
  progress: WishProgress
  skin: WishSkinKey | null
  visibility: WishVisibility
}

/** `privateKey`: đang xem qua link bí mật của ước RIÊNG TƯ (/dieu-uoc/rieng/<key>). */
export default function WishDetail({
  wish,
  privateKey,
  more,
}: {
  wish: PublicWish
  privateKey?: string
  more?: WishMore
}) {
  const router = useRouter()
  const isPrivate = !!privateKey
  const user = useScene((s) => s.user)
  const showToast = useScene((s) => s.showToast)
  const verified = wish.verified
  const isSeed = wish.id.startsWith('seed-')

  // chủ nhân điều ước? (server xác nhận qua /api/me/wishes?id=) -> hiện bảng chỉnh
  const [own, setOwn] = useState<Own | null>(
    DEMO && verified
      ? {
          progress: wish.achieved ? 'achieved' : 'trying',
          skin: null,
          visibility: isPrivate ? 'private' : 'public',
        }
      : null,
  )
  const [skin, setSkin] = useState<WishSkinKey>(isWishSkin(wish.skin) ? wish.skin : DEFAULT_SKIN)
  const [frame, setFrame] = useState<WishFrameKey>(isWishFrame(wish.frame) ? wish.frame : DEFAULT_FRAME)
  const [achieved, setAchieved] = useState(wish.achieved)
  // pháo giấy: nổ 1 lần khi mở trang ước đã thành, nổ lại khi chủ vừa đánh dấu "Đã đạt được"
  const [burst, setBurst] = useState(wish.achieved ? 1 : 0)
  const [busy, setBusy] = useState(false)
  const [comments, setComments] = useState(wish.commentCount)
  const [myRx, setMyRx] = useMyReactions([wish.id])

  useEffect(() => {
    if (DEMO || !user || !verified || isSeed) return
    let alive = true
    getIdToken()
      .then((token) =>
        token
          ? fetch(`/api/me/wishes?id=${encodeURIComponent(wish.id)}`, {
              headers: { Authorization: `Bearer ${token}` },
            })
          : null,
      )
      .then((r) => (r && r.ok ? r.json() : null))
      .then((j) => {
        const it = j?.items?.[0]
        if (!alive) return
        setOwn(
          it
            ? {
                progress: it.progress === 'achieved' ? 'achieved' : 'trying',
                skin: isWishSkin(it.skin) ? it.skin : null,
                visibility: it.visibility === 'private' ? 'private' : 'public',
              }
            : null,
        )
      })
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [user, verified, isSeed, wish.id])
  const isOwner = !!own && (DEMO || !!user)

  const save = async (patch: { skin?: WishSkinKey; frame?: WishFrameKey; progress?: WishProgress; visibility?: WishVisibility }) => {
    if (DEMO) return {}
    setBusy(true)
    try {
      const token = await getIdToken()
      const r = await fetch('/api/me/wishes', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ id: wish.id, ...patch }),
      })
      if (!r.ok) {
        const b = await r.json().catch(() => ({}))
        showToast(b?.error ?? 'Chưa lưu được, thử lại nhé')
        return null
      }
      return ((await r.json().catch(() => ({}))) ?? {}) as {
        privateUrl?: string | null
      }
    } catch {
      showToast('Chưa lưu được, thử lại nhé')
      return null
    } finally {
      setBusy(false)
    }
  }

  const pickSkin = async (k: WishSkinKey) => {
    if (k === skin || busy) return
    const prev = skin
    setSkin(k)
    if (!(await save({ skin: k }))) setSkin(prev)
  }
  const pickFrame = async (k: WishFrameKey) => {
    if (k === frame || busy) return
    const prev = frame
    setFrame(k)
    if (!(await save({ frame: k }))) setFrame(prev)
  }
  const pickProgress = async (p: WishProgress) => {
    if (busy || (p === 'achieved') === achieved) return
    const prev = achieved
    setAchieved(p === 'achieved')
    if (!(await save({ progress: p }))) setAchieved(prev)
    else if (p === 'achieved') setBurst((b) => b + 1)
  }

  // Đổi công khai <-> riêng tư: chuyển sang đúng địa chỉ mới (link #số không mở được ước riêng tư và ngược lại)
  const pickVisibility = async (v: WishVisibility) => {
    if (busy || !own || own.visibility === v) return
    if (DEMO) {
      setOwn({ ...own, visibility: v })
      return
    }
    const res = await save({ visibility: v })
    if (!res) return
    setOwn({ ...own, visibility: v })
    if (v === 'private' && res.privateUrl) {
      showToast('Đã chuyển riêng tư. Chỉ ai có link mới xem được.')
      router.replace(res.privateUrl)
    } else if (v === 'public') {
      showToast('Đã công khai, điều ước lên lại cây.')
      router.replace(`/dieu-uoc/${wish.no}`)
    }
  }

  const sharePath = privateKey ? privateWishPath(privateKey) : `/dieu-uoc/${wish.no}`
  const shareUrl = () => `${window.location.origin}${sharePath}`

  const look = verified ? WISH_SKINS[skin] : PLAIN_SKIN

  return (
    <div
      className={`pg wd${verified ? ' wd-fancy' : ' wd-plain'}`}
      style={skinVars(look) as React.CSSProperties}
      data-skin={verified ? skin : 'plain'}
    >
      <AuthBridge />
      {verified ? <div className="wd-bg" aria-hidden /> : <PageSky theme={wish.theme} />}

      <div className="pg-scroll wd-scroll">
        <nav className="wd-top">
          <Link href="/" className="wd-back">
            <Icon name="back" size={16} />
            Về cây ước nguyện
          </Link>
          <Link href="/dieu-uoc" className="wd-back">
            <Icon name="list" size={16} />
            Tất cả điều ước
          </Link>
        </nav>

        <div className="wd-layout">
          <div className="wd-main">
            <article className={`wd-paper${verified ? ' is-verified' : ''}`}>
              {verified && <WishFrame frame={frame} />}
              <span className="wd-string" aria-hidden />
              {verified && <Sparkles key={skin} />}
              <header className="wd-head">
                <span className="wd-no">{formatNo(wish.no)}</span>
                <ThemeMark theme={wish.theme} solid />
                <span className="wd-seal" aria-hidden>
                  Ước
                </span>
              </header>
              {isPrivate && (
                <span className="wd-private">
                  <Icon name="lock" size={14} />
                  Riêng tư · chỉ ai có link mới xem được
                </span>
              )}
              {wish.image && <WishPhoto image={wish.image} variant="detail" />}
              <p className="wd-text">“{wish.text}”</p>
              <footer className="wd-foot">
                <span className={verified && wish.author ? 'wd-author spk-name' : 'wd-author'}>{wish.author || 'Ẩn danh'}</span>
                {wish.createdAt > 0 && <time dateTime={new Date(wish.createdAt).toISOString()}>{formatWishTime(wish.createdAt)}</time>}
                {wish.storyNo && (
                  <Link className="wish-story" href={`/tam-su/${wish.storyNo}`} title="Đọc câu chuyện phía sau điều ước này">
                    <Icon name="book" size={14} />
                    Câu chuyện
                  </Link>
                )}
              </footer>
              {burst > 0 && achieved && <Confetti key={burst} />}
              {achieved && (
                <span className="wd-done">
                  <Icon name="check" size={16} />
                  Đã đạt được
                </span>
              )}
            </article>

            {/* MỘT tấm chung dưới tờ ước: cảm xúc + chia sẻ -> bình luận -> câu chuyện / hành trình / bảng chủ nhân
            (các phần chỉ ngăn bằng đường kẻ mảnh, không tách thành nhiều card rời) */}
            <section className="wd-sheet" aria-label="Cảm xúc, bình luận và chia sẻ">
              <div className="wd-bar">
                <div className="wd-bar-rx">
                  <Reactions
                    wishId={wish.id}
                    counts={wish.reactions}
                    mine={myRx[wish.id]}
                    onMine={(m) => setMyRx((x) => ({ ...x, [wish.id]: m }))}
                  />
                </div>
                <ShareMenu
                  url={shareUrl}
                  fbUrl={`https://cayuocnguyen.io.vn${sharePath}`}
                  title={`Điều ước ${formatNo(wish.no)} · Cây Ước Nguyện`}
                  text={`“${wish.text}”`}
                >
                  {/* hành động phụ gom vào cùng menu, không thành nút riêng */}
                  <ReportButton wishId={wish.id} label="Báo cáo điều ước" />
                </ShareMenu>
              </div>

              {!isSeed && (
                <div className="wd-part wd-comments" id="binh-luan">
                  <div className="wd-comments-head">
                    <h2>{comments > 0 ? `${comments} bình luận` : 'Bình luận'}</h2>
                  </div>
                  <WishThread wishId={wish.id} onCount={setComments} />
                </div>
              )}

              {verified && (
                <WishJourney
                  wishId={wish.id}
                  steps={wish.steps ?? []}
                  followCount={wish.followCount ?? 0}
                  isOwner={isOwner}
                  achieved={achieved}
                  disabled={isSeed && !DEMO}
                  onAchieve={() => pickProgress('achieved')}
                />
              )}

              {isOwner && (
                // tuỳ chỉnh của chủ nhân: gập lại (ít dùng), mở khi cần — không chiếm chỗ người đọc
                <details className="wd-part wd-panel">
                  <summary>
                    <Icon name="pen" size={16} />
                    Tuỳ chỉnh trang điều ước của bạn
                    {DEMO && <small> · xem thử, không lưu</small>}
                  </summary>
                  <div className="wd-row">
                    <span className="wd-label">Giao diện</span>
                    <div className="wd-swatches" role="radiogroup" aria-label="Giao diện trang">
                      {WISH_SKIN_KEYS.map((k) => (
                        <button
                          key={k}
                          role="radio"
                          aria-checked={k === skin}
                          className="wd-swatch"
                          disabled={busy}
                          onClick={() => pickSkin(k)}
                          title={WISH_SKINS[k].label}
                        >
                          <i style={{ background: WISH_SKINS[k].bg }} />
                          <span>{WISH_SKINS[k].label}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="wd-row">
                    <span className="wd-label">Khung</span>
                    <div className="wd-swatches" role="radiogroup" aria-label="Khung tờ ước">
                      {WISH_FRAME_KEYS.map((k) => (
                        <button
                          key={k}
                          role="radio"
                          aria-checked={k === frame}
                          className="wd-swatch wd-frame-opt"
                          disabled={busy}
                          onClick={() => pickFrame(k)}
                          title={WISH_FRAMES[k].hint}
                        >
                          <i className="wd-frame-mini" aria-hidden>
                            <WishFrame frame={k} />
                          </i>
                          <span>{WISH_FRAMES[k].label}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="wd-row">
                    <span className="wd-label">Hiển thị</span>
                    <div className="acc-progress" role="group" aria-label="Chế độ hiển thị">
                      {(['public', 'private'] as WishVisibility[]).map((k) => (
                        <button
                          key={k}
                          className={`acc-seg s-${k}`}
                          aria-pressed={own?.visibility === k}
                          disabled={busy}
                          onClick={() => pickVisibility(k)}
                        >
                          <Icon name={k === 'private' ? 'lock' : 'globe'} size={15} />
                          {k === 'private' ? 'Riêng tư' : 'Công khai'}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="wd-row">
                    <span className="wd-label">Tiến độ</span>
                    <div className="acc-progress" role="group" aria-label="Tiến độ điều ước">
                      {(['trying', 'achieved'] as WishProgress[]).map((k) => (
                        <button
                          key={k}
                          className={`acc-seg s-${k}`}
                          aria-pressed={(k === 'achieved') === achieved}
                          disabled={busy}
                          onClick={() => pickProgress(k)}
                        >
                          <Icon name={k === 'achieved' ? 'check' : 'hourglass'} size={15} />
                          {PROGRESS_LABEL[k]}
                        </button>
                      ))}
                    </div>
                  </div>
                  <p className="wd-note">
                    {own?.visibility === 'private'
                      ? 'Riêng tư: không treo trên cây, không hiện ở danh sách hay tìm kiếm. Chỉ ai có link trên mới mở được.'
                      : 'Giao diện, khung và dấu “Đã đạt được” hiện cho mọi người mở link, kể cả ảnh xem trước khi gửi qua Zalo, Messenger.'}{' '}
                    <Link href="/tai-khoan">Tất cả điều ước của tôi</Link>
                  </p>
                </details>
              )}

              {!verified && (
                <p className="wd-cta">
                  Điều ước của người đăng nhập có trang lấp lánh và tự chọn được giao diện. <Link href="/">Ra cây viết một điều ước</Link>
                </p>
              )}
            </section>
          </div>

          {more && (
            <aside className="wd-aside">
              <ReadMore more={more} />
            </aside>
          )}
        </div>
      </div>
    </div>
  )
}

// Pháo giấy đỏ/vàng bắn ra từ tờ ước (CSS thuần, chỉ transform/opacity; tắt khi giảm chuyển động).
const CONFETTI = Array.from({ length: 18 }, (_, i) => {
  const a = (i / 18) * Math.PI * 2 + (i % 3) * 0.21
  const r = 120 + ((i * 37) % 90)
  return {
    x: Math.round(Math.cos(a) * r),
    y: Math.round(Math.sin(a) * r * 0.8 - 40),
    rot: (i * 67) % 360,
    d: (i % 4) * 0.04,
    gold: i % 3 === 0,
  }
})
function Confetti() {
  return (
    <span className="wd-confetti" aria-hidden>
      {CONFETTI.map((c, i) => (
        <i
          key={i}
          className={c.gold ? 'gold' : undefined}
          style={
            {
              '--cx': `${c.x}px`,
              '--cy': `${c.y}px`,
              '--cr': `${c.rot}deg`,
              animationDelay: `${c.d}s`,
            } as React.CSSProperties
          }
        />
      ))}
    </span>
  )
}

/** Khối "Đọc tiếp": ước liền trước/sau + vài ước cùng chủ đề (dựng sẵn ở server, có trong HTML). */
function ReadMore({ more }: { more: WishMore }) {
  const { older, newer, related } = more
  if (!older && !newer && !related.length) return null
  const step = (w: WishLite | null, dir: 'prev' | 'next') =>
    w ? (
      <Link className={`wm-step ${dir}`} href={`/dieu-uoc/${w.no}`} rel={dir}>
        <span className="wm-step-k">
          {dir === 'prev' ? <Icon name="back" size={14} /> : null}
          {dir === 'prev' ? 'Ước trước' : 'Ước sau'} {formatNo(w.no)}
          {dir === 'next' ? (
            <span className="wm-flip">
              <Icon name="back" size={14} />
            </span>
          ) : null}
        </span>
        <span className="wm-step-t">{w.text}</span>
      </Link>
    ) : (
      <span className={`wm-step ${dir} empty`} aria-hidden />
    )
  return (
    <section className="wm" aria-labelledby="wm-h">
      <h2 id="wm-h" className="wm-h">
        Đọc tiếp
      </h2>
      {(older || newer) && (
        <nav className="wm-steps" aria-label="Điều ước kế bên">
          {step(older, 'prev')}
          {step(newer, 'next')}
        </nav>
      )}
      {related.length > 0 && (
        <ul className="wm-list">
          {related.map((w) => {
            const t = isThemeKey(w.theme) ? THEMES[w.theme] : null
            return (
              <li key={w.no} style={{ '--wm-c': t?.color ?? '#c8203a' } as React.CSSProperties}>
                <Link href={`/dieu-uoc/${w.no}`} className="wm-card">
                  <span className="wm-meta">
                    <b>{formatNo(w.no)}</b>
                    <ThemeMark theme={w.theme} size={12} />
                    {w.achieved ? <span className="wm-done">Đã đạt được</span> : null}
                  </span>
                  <span className="wm-text">“{w.text}”</span>
                </Link>
              </li>
            )
          })}
        </ul>
      )}
      <Link className="wm-all" href="/dieu-uoc">
        Xem tất cả điều ước
      </Link>
    </section>
  )
}
