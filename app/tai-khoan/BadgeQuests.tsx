'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import Badge from '@/components/ui/Badge'
import BadgeArt from '@/components/ui/BadgeArt'
import { getIdToken } from '@/lib/auth'
import { SkLine } from '@/components/ui/Skeleton'
import {
  BADGES,
  BADGE_ORDER,
  PIONEER_LIMIT,
  bestBadge,
  questProgress,
  readStats,
  type BadgeKey,
  type BadgeStats,
} from '@/lib/badges'

type Data = { stats: BadgeStats; pioneer: boolean; pioneerNo: number | null; pioneersLeft: number }

// Đường dẫn để làm nhiệm vụ
const GO: Record<BadgeKey, { href: string; label: string }> = {
  'mo-loi': { href: '/tam-su/viet', label: 'Viết bài' },
  'tri-ky': { href: '/tam-su', label: 'Đọc và hồi âm' },
  'ke-chuyen': { href: '/tam-su/viet', label: 'Viết bài' },
  'loi-chuc': { href: '/dieu-uoc', label: 'Đọc điều ước' },
  'trao-thuong': { href: '/dieu-uoc', label: 'Thả cảm xúc' },
  'gieo-uoc': { href: '/', label: 'Treo điều ước' },
}

/** Trang cá nhân: huy hiệu đã mở (cái đang hiện cạnh tên) + NHIỆM VỤ mở huy hiệu kèm tiến độ. */
export default function BadgeQuests({ demo }: { demo: boolean }) {
  const [d, setD] = useState<Data | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    if (demo) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- dữ liệu mẫu khi dev chưa có Firebase
      setD({ stats: { ...readStats(null), comments: 4, reactions: 12, wishes: 5 }, pioneer: false, pioneerNo: null, pioneersLeft: 37 })
      return
    }
    let alive = true
    ;(async () => {
      const token = await getIdToken()
      const r = await fetch('/api/me/badges', { headers: { Authorization: `Bearer ${token}` } })
      const b = await r.json()
      if (!alive) return
      if (r.ok) setD({ ...b, stats: readStats(b.stats) })
      else setFailed(true)
    })().catch(() => alive && setFailed(true))
    return () => {
      alive = false
    }
  }, [demo])

  // chờ API: giữ chỗ khung huy hiệu (trước đây trả null -> danh sách ước bên dưới bị đẩy xuống khi tải xong)
  if (failed) return null
  if (!d)
    return (
      <section className="bq" aria-busy="true" aria-label="Đang tải huy hiệu">
        <div className="bq-head">
          <h2>Huy hiệu</h2>
          <SkLine width="60%" />
        </div>
        <ul className="bq-list sk-list">
          {[0, 1, 2, 3, 4].map((i) => (
            <li key={i} aria-hidden="true">
              <span className="sk sk-badge" />
              <div className="bq-main">
                <SkLine width={i % 2 ? '46%' : '58%'} h={15} />
                <SkLine width={i % 2 ? '80%' : '68%'} h={11} />
              </div>
              <SkLine width="70%" h={11} />
            </li>
          ))}
        </ul>
      </section>
    )
  const shown = bestBadge(d.stats, d.pioneer)
  const quests = BADGE_ORDER.filter((k) => k !== 'mo-loi' || d.pioneer || d.pioneersLeft > 0)

  return (
    <section className="bq" aria-label="Huy hiệu và nhiệm vụ">
      <div className="bq-head">
        <h2>Huy hiệu</h2>
        {shown ? (
          <p>
            Đang hiện cạnh tên bạn: <Badge k={shown} />
          </p>
        ) : (
          <p>Hoàn thành nhiệm vụ để mở huy hiệu, huy hiệu sẽ hiện cạnh tên bạn mỗi khi bình luận, hồi âm.</p>
        )}
      </div>
      <ul className="bq-list">
        {quests.map((k) => {
          const p = questProgress(k, d.stats, d.pioneer)
          const b = BADGES[k]
          return (
            <li key={k} className={p.done ? 'done' : undefined}>
              {/* chưa mở = huân chương XÁM (không dùng icon khoá) */}
              <BadgeArt k={k} size={52} locked={!p.done} />
              <div className="bq-main">
                <b>{b.label}</b>
                <span className="bq-quest">
                  {k === 'mo-loi' && !d.pioneer
                    ? `${b.quest} — còn ${d.pioneersLeft}/${PIONEER_LIMIT} suất`
                    : k === 'mo-loi' && d.pioneerNo
                      ? `Bạn là người thứ ${d.pioneerNo} mở lời`
                      : b.quest}
                </span>
                {k !== 'mo-loi' && (
                  <span className="bq-bar" aria-label={`${p.have}/${p.goal}`}>
                    <span style={{ width: `${(p.have / p.goal) * 100}%` }} />
                  </span>
                )}
              </div>
              {p.done ? (
                <span className="bq-state">Đã mở</span>
              ) : (
                <span className="bq-side">
                  {k !== 'mo-loi' && (
                    <i>
                      {p.have}/{p.goal}
                    </i>
                  )}
                  <Link className="pg-act" href={GO[k].href}>
                    {GO[k].label}
                  </Link>
                </span>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
