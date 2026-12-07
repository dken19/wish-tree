'use client'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useScene } from '@/store/useScene'
import Icon, { type IconName } from './Icon'

type Item = {
  key: string
  icon: IconName
  label: string
  hint: string
  run: (router: ReturnType<typeof useRouter>) => void
}

const ITEMS: Item[] = [
  {
    key: 'tree',
    icon: 'tree',
    label: 'Cây ước nguyện',
    hint: 'Về cây',
    run: () => {
      const s = useScene.getState()
      s.setComposerOpen(false)
    },
  },
  {
    key: 'write',
    icon: 'pen',
    label: 'Viết điều ước',
    hint: 'Gửi điều ước lên cây',
    run: () => {
      const s = useScene.getState()
      s.setComposerOpen(true)
    },
  },
  {
    key: 'groves',
    icon: 'users',
    label: 'Cây của tôi',
    hint: 'Cây ước kín cho lớp, gia đình, hội bạn',
    run: (router) => {
      router.push('/cay-cua-toi')
    },
  },
  {
    key: 'forum',
    icon: 'chat',
    label: 'Trải lòng',
    hint: 'Viết bài dài, kể chuyện, được lắng nghe',
    run: (router) => {
      router.push('/tam-su')
    },
  },
  {
    key: 'all',
    icon: 'list',
    label: 'Tất cả ước nguyện',
    hint: 'Tìm theo số, chủ đề, ngày',
    run: (router) => {
      router.push('/dieu-uoc')
    },
  },
  {
    key: 'done',
    icon: 'check',
    label: 'Bảng Ước Thành',
    hint: 'Những điều ước đã thành sự thật',
    run: (router) => {
      router.push('/uoc-thanh')
    },
  },
  {
    key: 'me',
    icon: 'user',
    label: 'Điều ước của tôi',
    hint: 'Đánh dấu ước đã đạt được',
    run: (router) => {
      router.push('/tai-khoan')
    },
  },
  {
    key: 'funny',
    icon: 'smile',
    label: 'Góc xàm xí',
    hint: 'Ước không lên cây, kèm lời phê',
    run: (router) => {
      router.push('/xam-xi')
    },
  },
]

export default function NavDock() {
  const router = useRouter()
  const navOpen = useScene((s) => s.navOpen)
  const setNavOpen = useScene((s) => s.setNavOpen)
  const composerOpen = useScene((s) => s.composerOpen)
  // số bài ở Gốc Cây Tâm Sự: chỉ tải khi mở menu lần đầu (đỡ 1 request cho người không mở)
  const [postCount, setPostCount] = useState<number | null>(null)
  useEffect(() => {
    if (!navOpen || postCount !== null) return
    fetch('/api/forum/count')
      .then((r) => r.json())
      .then((b) => setPostCount(typeof b.count === 'number' ? b.count : 0))
      .catch(() => {})
  }, [navOpen, postCount])

  // Bảng viết (Composer) là sheet trượt từ đáy
  // → ẩn dock cho gọn, tránh chồng nút.
  if (composerOpen) return null

  const onPick = (it: Item) => {
    it.run(router)
    setNavOpen(false)
  }

  return (
    <div className={`navdock${navOpen ? ' open' : ''}`}>
      {/* lớp chạm trong suốt: bấm ra ngoài là đóng */}
      {navOpen && (
        <button
          className="nav-scrim"
          aria-label="Đóng menu"
          onClick={() => setNavOpen(false)}
        />
      )}

      <div className="nav-items">
        {ITEMS.map((it, i) => (
          <button
            key={it.key}
            className={`nav-item${it.key === 'tree' ? ' on' : ''}`}
            style={{ transitionDelay: navOpen ? `${i * 38}ms` : '0ms' }}
            onClick={() => onPick(it)}
          >
            <span className="nav-label">
              <b>
                {it.label}
                {it.key === 'forum' && postCount !== null && (
                  <span className="nav-count" aria-label={`${postCount} bài viết`}>
                    {postCount.toLocaleString('vi-VN')}
                  </span>
                )}
              </b>
              <i>{it.hint}</i>
            </span>
            <span className="nav-ic">
              <Icon name={it.icon} size={22} />
            </span>
          </button>
        ))}
        {/* link pháp lý/giới thiệu: dời từ màn hình chính vào cuối menu (luôn có trong DOM cho crawler) */}
        <nav
          className="nav-legal"
          aria-label="Thông tin"
          style={{ transitionDelay: navOpen ? `${ITEMS.length * 38}ms` : '0ms' }}
        >
          <a href="/gioi-thieu">Giới thiệu</a>
          <a href="/chinh-sach-bao-mat">Bảo mật</a>
          <a href="/dieu-khoan">Điều khoản</a>
          <a href="/lien-he">Liên hệ</a>
        </nav>
      </div>

      <button
        className="nav-fab"
        aria-label={navOpen ? 'Đóng menu' : 'Mở menu'}
        aria-expanded={navOpen}
        onClick={() => setNavOpen(!navOpen)}
      >
        <span className="nav-fab-ic">
          <Icon name={navOpen ? 'x' : 'menu'} size={22} />
          <small>{navOpen ? 'Đóng' : 'Menu'}</small>
        </span>
      </button>
    </div>
  )
}
