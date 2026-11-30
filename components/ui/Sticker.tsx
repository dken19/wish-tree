'use client'
import { useState } from 'react'
import { QUICK_EMOJI, STICKERS, STICKER_KEYS, type StickerKey } from '@/lib/stickers'
import Icon from './Icon'
import ReactionIcon from './ReactionIcon'

/** 1 nhãn dán (con tem bo tròn: hình + chữ thư pháp). `small` cho ô chọn. */
export function Sticker({ k, small }: { k: StickerKey; small?: boolean }) {
  const s = STICKERS[k]
  return (
    <span className={`stk${small ? ' sm' : ''}`} style={{ '--stk-c': s.color } as React.CSSProperties}>
      <span className="stk-art">
        {s.art.kind === 'rx' ? (
          <ReactionIcon kind={s.art.rx} size={small ? 22 : 30} />
        ) : (
          <Icon name={s.art.icon} size={small ? 20 : 28} />
        )}
      </span>
      <span className="stk-label">{s.label}</span>
    </span>
  )
}

/**
 * Hàng nút dưới ô bình luận: "Nhãn dán" (chọn 1, xem trước, bấm lại để bỏ) + "Biểu cảm" (chèn vào chữ).
 * Dùng chung cho WishThread (bình luận điều ước) và hồi âm Gốc Cây Tâm Sự.
 */
export function StickerBar({
  sticker,
  onSticker,
  onEmoji,
}: {
  sticker: StickerKey | null
  onSticker: (k: StickerKey | null) => void
  onEmoji: (e: string) => void
}) {
  const [open, setOpen] = useState<'stk' | 'emo' | null>(null)
  return (
    <div className="stk-bar">
      <div className="stk-tabs">
        <button
          type="button"
          className={`stk-tab${open === 'stk' ? ' on' : ''}`}
          aria-expanded={open === 'stk'}
          onClick={() => setOpen(open === 'stk' ? null : 'stk')}
        >
          <Icon name="sparkle" size={15} />
          Nhãn dán
        </button>
        <button
          type="button"
          className={`stk-tab${open === 'emo' ? ' on' : ''}`}
          aria-expanded={open === 'emo'}
          onClick={() => setOpen(open === 'emo' ? null : 'emo')}
        >
          <Icon name="smile" size={15} />
          Biểu cảm
        </button>
      </div>
      {open === 'stk' && (
        <div className="stk-grid" role="listbox" aria-label="Chọn nhãn dán">
          {STICKER_KEYS.map((k) => (
            <button
              key={k}
              type="button"
              role="option"
              aria-selected={sticker === k}
              className={sticker === k ? 'on' : undefined}
              onClick={() => {
                onSticker(sticker === k ? null : k)
                setOpen(null)
              }}
            >
              <Sticker k={k} small />
            </button>
          ))}
        </div>
      )}
      {open === 'emo' && (
        <div className="stk-emo" aria-label="Chèn biểu cảm">
          {QUICK_EMOJI.map((e) => (
            <button key={e} type="button" onClick={() => onEmoji(e)}>
              {e}
            </button>
          ))}
        </div>
      )}
      {sticker && (
        <div className="stk-picked">
          <Sticker k={sticker} />
          <button type="button" className="wt-link" onClick={() => onSticker(null)} aria-label="Bỏ nhãn dán">
            <Icon name="x" size={14} />
            Bỏ
          </button>
        </div>
      )}
    </div>
  )
}
