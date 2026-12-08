import type { Metadata } from 'next'
import Link from 'next/link'
import PageShell from '@/components/ui/PageShell'
import MoreMenu from '@/components/ui/MoreMenu'
import Icon from '@/components/ui/Icon'
import ThemeMark from '@/components/ui/ThemeMark'
import { achievedWishes } from '@/lib/journeyServer'
import { stepsDone } from '@/lib/journey'
import { THEMES, isThemeKey } from '@/lib/themes'
import { formatNo, splitWishTime } from '@/lib/wishMeta'

export const metadata: Metadata = {
  title: 'Bảng Ước Thành — những điều ước đã thành sự thật',
  description:
    'Những điều ước đã thành sự thật trên Cây Ước Nguyện: từng được treo lên cây, đi qua từng chặng, rồi chính người viết đánh dấu "Đã đạt được".',
  alternates: { canonical: '/uoc-thanh' },
}

// ISR 5 phút; chủ ước đánh dấu Đã đạt / sửa chặng thì revalidatePath('/uoc-thanh') làm mới ngay.
export const revalidate = 300

const LIMIT = 120

export default async function UocThanhPage() {
  const wishes = await achievedWishes(LIMIT)
  const n = wishes.length
  return (
    <PageShell
      title="Bảng Ước Thành"
      lead="Những tờ ước từng treo lên cây, đi qua từng chặng, rồi chính người viết đánh dấu là đã thành sự thật."
      clock={false}
      menu={
        n > 0 ? (
          <MoreMenu
            label="Số liệu"
            items={[]}
            info={
              <p className="pg-more-stats">
                <span>
                  <b>{n >= LIMIT ? `Hơn ${LIMIT}` : n.toLocaleString('vi-VN')}</b> điều ước đã thành
                </span>
              </p>
            }
          />
        ) : null
      }
    >
      {n === 0 ? (
        <div className="ut-empty">
          <p>Chưa có điều ước nào được đánh dấu là đã thành. Biết đâu tờ đầu tiên là của bạn.</p>
          <p>
            Viết một điều ước khi đã đăng nhập, chia nó thành vài chặng, mời bạn bè đồng hành. Ngày bạn tích chặng cuối, điều ước sẽ lên bảng này.
          </p>
          <Link className="pg-btn primary" href="/">
            Ra cây treo điều ước
          </Link>
        </div>
      ) : (
        <ol className="wl ut-list">
          {wishes.map((w) => {
            const tk = isThemeKey(w.theme) ? w.theme : null
            const [day] = splitWishTime(w.achievedAt || w.createdAt)
            const steps = w.steps ?? []
            return (
              <li key={w.id} className="tk ut" style={{ '--tk-c': tk ? THEMES[tk].color : undefined } as React.CSSProperties}>
                <div className="tk-stub">
                  {w.no ? (
                    <Link className="tk-no" href={`/dieu-uoc/${w.no}`}>
                      {formatNo(w.no)}
                    </Link>
                  ) : null}
                  {day && (
                    <span className="tk-date">
                      Thành
                      <br />
                      {day}
                    </span>
                  )}
                </div>
                <div className="tk-body">
                  <span className="ut-stamp" aria-hidden>
                    Đã thành
                  </span>
                  <p className="tk-text">
                    {w.no ? <Link href={`/dieu-uoc/${w.no}`}>{w.text}</Link> : w.text}
                  </p>
                  <div className="tk-meta">
                    <ThemeMark theme={w.theme} />
                    <span>{w.author || 'Ẩn danh'}</span>
                    {steps.length > 0 && (
                      <span className="ut-meta">
                        {stepsDone(steps)}/{steps.length} chặng
                      </span>
                    )}
                    {w.followCount > 0 && (
                      <span className="ut-meta">
                        <Icon name="users" size={14} />
                        {w.followCount.toLocaleString('vi-VN')} người đồng hành
                      </span>
                    )}
                  </div>
                </div>
              </li>
            )
          })}
        </ol>
      )}
      <p className="ut-foot">
        Điều ước của bạn đang ở chặng nào? Mở trang điều ước để chia chặng, rồi gửi link cho bạn bè đồng hành.{' '}
        <Link href="/tai-khoan">Điều ước của tôi</Link>
      </p>
    </PageShell>
  )
}
