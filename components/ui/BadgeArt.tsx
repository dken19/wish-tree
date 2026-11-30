'use client'
import { useId } from 'react'
import type { BadgeKey } from '@/lib/badges'

// HÌNH HUY HIỆU: huân chương SVG (dải ruy băng + đĩa gradient + vành + biểu tượng kem ở giữa), vẽ tay,
// KHÔNG ảnh ngoài/emoji. `locked` -> xám mờ (CSS .bga.locked), không dùng icon khoá.
const PALETTE: Record<BadgeKey, { hi: string; lo: string; rib: string }> = {
  'mo-loi': { hi: '#ffe08a', lo: '#d39a1c', rib: '#c8102e' },
  'tri-ky': { hi: '#9ee6be', lo: '#2f8f62', rib: '#1f6b49' },
  'ke-chuyen': { hi: '#c9b8ff', lo: '#6a4fc9', rib: '#4a3496' },
  'loi-chuc': { hi: '#9fdcf0', lo: '#2a86b0', rib: '#1d5f80' },
  'trao-thuong': { hi: '#ffb3c4', lo: '#d6345e', rib: '#9c1838' },
  'gieo-uoc': { hi: '#ffc39a', lo: '#d9542b', rib: '#a3321a' },
}

const HEART =
  'M12 21s-7.5-4.6-9.6-9.2C1 8.6 3 5 6.6 5c2 0 3.5 1.1 4.4 2.6h2C13.9 6.1 15.4 5 17.4 5 21 5 23 8.6 21.6 11.8 19.5 16.4 12 21 12 21z'

function Emblem({ k }: { k: BadgeKey }) {
  const ink = '#fff8e6'
  const line = 'rgba(80, 40, 10, 0.35)'
  switch (k) {
    case 'mo-loi': // bong bóng lời nói + 3 chấm + tia sáng
      return (
        <g>
          <path
            d="M21 21h22a5 5 0 0 1 5 5v9a5 5 0 0 1-5 5H32l-7 6v-6h-4a5 5 0 0 1-5-5v-9a5 5 0 0 1 5-5z"
            fill={ink}
            stroke={line}
            strokeWidth="1"
          />
          <circle cx="25" cy="30.5" r="2.1" fill="#c8102e" />
          <circle cx="32" cy="30.5" r="2.1" fill="#c8102e" />
          <circle cx="39" cy="30.5" r="2.1" fill="#c8102e" />
          <path d="M47 13c.4 2.6 1.6 3.8 4.2 4.2-2.6.4-3.8 1.6-4.2 4.2-.4-2.6-1.6-3.8-4.2-4.2 2.6-.4 3.8-1.6 4.2-4.2z" fill={ink} />
        </g>
      )
    case 'tri-ky': // hai trái tim lồng nhau
      return (
        <g>
          <path d={HEART} transform="translate(14 17) scale(1.05)" fill={ink} stroke={line} strokeWidth="1" />
          <path d={HEART} transform="translate(25 20) scale(1.05)" fill="#ffe1e8" stroke={line} strokeWidth="1" />
        </g>
      )
    case 'ke-chuyen': // sách mở + bút lông
      return (
        <g>
          <path d="M16 23c5.5-2.2 11-2 16 1.2 5-3.2 10.5-3.4 16-1.2v18c-5.5-2.2-11-2-16 1.2-5-3.2-10.5-3.4-16-1.2z" fill={ink} stroke={line} strokeWidth="1" />
          <path d="M32 24.2v18M20 28c3-.9 6-.8 8.6.4M20 32.5c3-.9 6-.8 8.6.4M35.4 28.4c2.6-1.2 5.6-1.3 8.6-.4M35.4 32.9c2.6-1.2 5.6-1.3 8.6-.4" stroke={line} strokeWidth="1.2" fill="none" strokeLinecap="round" />
          <path d="M44 12l3 3-9 10-4 1 1-4z" fill="#3a2470" opacity="0.85" />
        </g>
      )
    case 'loi-chuc': // phong thư + tim
      return (
        <g>
          <rect x="16" y="21" width="32" height="22" rx="3" fill={ink} stroke={line} strokeWidth="1" />
          <path d="M17 23l15 11 15-11" fill="none" stroke={line} strokeWidth="1.4" strokeLinejoin="round" />
          <path d={HEART} transform="translate(26.2 30) scale(0.48)" fill="#d6243a" />
        </g>
      )
    case 'trao-thuong': // trái tim lớn + 2 tim nhỏ bay lên
      return (
        <g>
          <path d={HEART} transform="translate(17 17) scale(1.25)" fill={ink} stroke={line} strokeWidth="0.9" />
          <path d={HEART} transform="translate(41 11) scale(0.42)" fill={ink} />
          <path d={HEART} transform="translate(13 13) scale(0.32)" fill={ink} />
        </g>
      )
    case 'gieo-uoc': // mầm cây + tờ ước đỏ treo
      return (
        <g>
          <path d="M20 43c4-3 20-3 24 0" fill="none" stroke={ink} strokeWidth="2.4" strokeLinecap="round" />
          <path d="M32 43V28" stroke={ink} strokeWidth="2.4" strokeLinecap="round" />
          <path d="M32 31c-7 0-10.5-4.5-10.5-10.5 7 0 10.5 4.5 10.5 10.5z" fill={ink} stroke={line} strokeWidth="1" />
          <path d="M32 28c0-7 4.5-10.5 10.5-10.5 0 7-4.5 10.5-10.5 10.5z" fill={ink} stroke={line} strokeWidth="1" />
          <path d="M42.5 18v4" stroke={ink} strokeWidth="1" />
          <rect x="40" y="22" width="5" height="8" rx="0.8" fill="#c8102e" stroke="#fff8e6" strokeWidth="0.6" />
        </g>
      )
  }
}

export default function BadgeArt({ k, size = 48, locked }: { k: BadgeKey; size?: number; locked?: boolean }) {
  const id = useId().replace(/:/g, '')
  const c = PALETTE[k]
  return (
    <svg
      className={`bga${locked ? ' locked' : ''}`}
      width={size}
      height={size}
      viewBox="0 0 64 64"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <radialGradient id={`d${id}`} cx="35%" cy="28%" r="80%">
          <stop offset="0" stopColor={c.hi} />
          <stop offset="1" stopColor={c.lo} />
        </radialGradient>
        <linearGradient id={`r${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff3c2" />
          <stop offset="0.5" stopColor="#e2b54a" />
          <stop offset="1" stopColor="#a9781a" />
        </linearGradient>
      </defs>
      {/* dải ruy băng */}
      <path d="M22 44l-5 17 7.5-3.5 4 5.5 3.5-15z" fill={c.rib} />
      <path d="M42 44l5 17-7.5-3.5-4 5.5-3.5-15z" fill={c.rib} />
      {/* vành vàng + đĩa */}
      <circle cx="32" cy="31" r="25" fill={`url(#r${id})`} />
      <circle cx="32" cy="31" r="21.5" fill={`url(#d${id})`} />
      <circle cx="32" cy="31" r="21.5" fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth="1" strokeDasharray="2 2.4" />
      {/* ánh sáng chéo */}
      <path d="M14 22a21.5 21.5 0 0 1 22-12.4" fill="none" stroke="rgba(255,255,255,0.55)" strokeWidth="2.2" strokeLinecap="round" />
      <Emblem k={k} />
    </svg>
  )
}
