'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import Icon from './Icon'

export type SlideImage = { url: string; w: number; h: number }

/**
 * SLIDE ẢNH (bài Trải lòng): 1 khung, vuốt ngang / mũi tên / chấm để chuyển — KHÔNG xếp dọc cho dài.
 * Cuộn bằng CSS scroll-snap (trình duyệt tự lo vuốt, mượt trên mobile, 0 JS mỗi frame); chỉ số ảnh hiện tại
 * đọc từ scrollLeft lúc cuộn (rAF gộp). Khung tỉ lệ theo ảnh ĐẦU, kẹp 4:5 → 16:9; ảnh lệch tỉ lệ -> contain +
 * nền mờ của chính ảnh (giống WishPhoto). Bấm ảnh -> xem lớn (lightbox: ←/→, Esc, vuốt).
 */
export default function PhotoSlider({ images, alt }: { images: SlideImage[]; alt: string }) {
  const track = useRef<HTMLDivElement>(null)
  const [idx, setIdx] = useState(0)
  const [open, setOpen] = useState<number | null>(null)
  const n = images.length

  const onScroll = useCallback(() => {
    const el = track.current
    if (!el) return
    requestAnimationFrame(() => setIdx(Math.round(el.scrollLeft / Math.max(1, el.clientWidth))))
  }, [])

  const go = (i: number) => {
    const el = track.current
    if (!el) return
    const to = Math.max(0, Math.min(n - 1, i))
    el.scrollTo({ left: to * el.clientWidth, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  }

  if (!n) return null
  const r0 = images[0].w / images[0].h
  const ratio = Math.min(16 / 9, Math.max(4 / 5, r0))

  return (
    <div className="ps" role="region" aria-roledescription="slide ảnh" aria-label={`${n} ảnh đính kèm`}>
      <div className="ps-track" ref={track} onScroll={onScroll} style={{ aspectRatio: String(ratio) }}>
        {images.map((im, i) => (
          <button
            key={im.url}
            type="button"
            className="ps-slide"
            aria-label={`Xem ảnh ${i + 1}/${n} cỡ lớn`}
            onClick={() => setOpen(i)}
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- cùng URL, trình duyệt dùng lại ảnh */}
            <img className="ps-fill" src={im.url} alt="" aria-hidden width={im.w} height={im.h} loading={i ? 'lazy' : 'eager'} decoding="async" />
            {/* eslint-disable-next-line @next/next/no-img-element -- ảnh đã nén WebP ở server */}
            <img
              className="ps-img"
              src={im.url}
              alt={n > 1 ? `${alt} (ảnh ${i + 1}/${n})` : alt}
              width={im.w}
              height={im.h}
              loading={i ? 'lazy' : 'eager'}
              decoding="async"
            />
          </button>
        ))}
      </div>
      {n > 1 && (
        <>
          <button type="button" className="ps-nav prev" aria-label="Ảnh trước" disabled={idx === 0} onClick={() => go(idx - 1)}>
            <Icon name="back" size={18} />
          </button>
          <button type="button" className="ps-nav next" aria-label="Ảnh sau" disabled={idx >= n - 1} onClick={() => go(idx + 1)}>
            <Icon name="back" size={18} />
          </button>
          <span className="ps-count" aria-live="polite">
            {idx + 1}/{n}
          </span>
          <div className="ps-dots">
            {images.map((im, i) => (
              <button
                key={im.url}
                type="button"
                aria-label={`Ảnh ${i + 1}`}
                aria-current={i === idx ? 'true' : undefined}
                onClick={() => go(i)}
              />
            ))}
          </div>
        </>
      )}
      {open !== null && <Lightbox images={images} start={open} alt={alt} onClose={() => setOpen(null)} />}
    </div>
  )
}

function Lightbox({ images, start, alt, onClose }: { images: SlideImage[]; start: number; alt: string; onClose: () => void }) {
  const [i, setI] = useState(start)
  const n = images.length
  const touch = useRef<number | null>(null)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      else if (e.key === 'ArrowLeft') setI((x) => Math.max(0, x - 1))
      else if (e.key === 'ArrowRight') setI((x) => Math.min(n - 1, x + 1))
    }
    window.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [n, onClose])
  const im = images[i]
  return createPortal(
    <div
      className="wp-box ps-box"
      role="dialog"
      aria-modal="true"
      aria-label={alt}
      onClick={onClose}
      onTouchStart={(e) => (touch.current = e.touches[0].clientX)}
      onTouchEnd={(e) => {
        if (touch.current === null) return
        const dx = e.changedTouches[0].clientX - touch.current
        touch.current = null
        if (Math.abs(dx) > 40) setI((x) => Math.max(0, Math.min(n - 1, x + (dx < 0 ? 1 : -1))))
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={im.url} alt={alt} width={im.w} height={im.h} onClick={(e) => e.stopPropagation()} />
      <button className="wp-close" aria-label="Đóng" onClick={onClose}>
        <Icon name="x" size={20} />
      </button>
      {n > 1 && (
        <>
          <button
            className="ps-nav prev"
            aria-label="Ảnh trước"
            disabled={i === 0}
            onClick={(e) => {
              e.stopPropagation()
              setI(i - 1)
            }}
          >
            <Icon name="back" size={20} />
          </button>
          <button
            className="ps-nav next"
            aria-label="Ảnh sau"
            disabled={i >= n - 1}
            onClick={(e) => {
              e.stopPropagation()
              setI(i + 1)
            }}
          >
            <Icon name="back" size={20} />
          </button>
          <span className="ps-count ps-count-box">
            {i + 1}/{n}
          </span>
        </>
      )}
    </div>,
    document.body
  )
}
