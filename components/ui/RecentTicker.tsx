'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useScene } from '@/store/useScene'
import { THEMES, isThemeKey } from '@/lib/themes'
import { formatNo } from '@/lib/wishMeta'
import Icon from './Icon'

type Item = { no: number; text: string; theme: string }

const ROTATE_MS = 6500

// Dải "Vừa treo" ở đáy trang chủ: lần lượt hiện vài điều ước mới nhất, bấm -> trang chi tiết.
// Cho người mới vào thấy ngay cây "có người", và có lối đọc tiếp thay vì chỉ ngắm rồi đi.
// Chỉ tải SAU khi cảnh 3D đã hiện (không tranh băng thông với asset cây); API cache CDN 60s.
// Chưa có dữ liệu -> giữ dòng gợi ý cũ.
export default function RecentTicker() {
  const sceneReady = useScene((s) => s.sceneReady)
  const hidden = useScene((s) => s.composerOpen || s.navOpen)
  const [items, setItems] = useState<Item[]>([])
  const [i, setI] = useState(0)

  useEffect(() => {
    if (!sceneReady) return
    let alive = true
    const id = setTimeout(() => {
      fetch('/api/wishes/recent')
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (alive && Array.isArray(d?.items)) setItems(d.items)
        })
        .catch(() => {})
    }, 1800)
    return () => {
      alive = false
      clearTimeout(id)
    }
  }, [sceneReady])

  useEffect(() => {
    if (items.length < 2 || hidden) return
    const id = setInterval(() => {
      if (document.visibilityState === 'visible') setI((x) => (x + 1) % items.length)
    }, ROTATE_MS)
    return () => clearInterval(id)
  }, [items.length, hidden])

  if (hidden) return null

  if (!items.length) {
    return (
      <div className="ui hint">
        Mỗi <b>tờ giấy</b> là một điều ước, bấm <b>số điều ước</b> ở góc trên để đọc. Mở <b>Menu</b> ở góc dưới để
        viết điều ước hoặc vào <b>Trải lòng</b> kể chuyện dài hơn.
      </div>
    )
  }

  const w = items[i % items.length]
  const color = isThemeKey(w.theme) ? THEMES[w.theme].color : '#c8203a'
  return (
    <div className="ui ticker" aria-live="polite">
      <Link key={w.no} href={`/dieu-uoc/${w.no}`} className="tkr-item" style={{ '--tkr-c': color } as React.CSSProperties}>
        <span className="tkr-label">
          <Icon name="lantern" size={13} />
          Vừa treo
        </span>
        <span className="tkr-text">“{w.text}”</span>
        <span className="tkr-no">{formatNo(w.no)}</span>
      </Link>
      <Link href="/dieu-uoc" className="tkr-all">
        Đọc thêm
        <Icon name="chev" size={13} />
      </Link>
    </div>
  )
}
