'use client'
import { BADGES, type BadgeKey } from '@/lib/badges'
import BadgeArt from './BadgeArt'

/** Huy hiệu cạnh tên (vd "Người Mở Lời"): viên nhỏ màu theo loại + huân chương mini. `big` cho trang cá nhân. */
export default function Badge({ k, big }: { k: BadgeKey; big?: boolean }) {
  const b = BADGES[k]
  return (
    <span className={`bdg bdg-${k}${big ? ' big' : ''}`} title={b.hint}>
      <BadgeArt k={k} size={big ? 24 : 18} />
      {b.label}
    </span>
  )
}
