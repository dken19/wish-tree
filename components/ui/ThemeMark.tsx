import Icon, { type IconName } from './Icon'
import { THEMES, isThemeKey, type ThemeKey } from '@/lib/themes'

/** Icon cho từng chủ đề điều ước (thay nhãn chữ trên thẻ ước cho gọn; tên chủ đề ở title + aria-label). */
const THEME_ICON: Record<ThemeKey, IconName> = {
  thi: 'pen',
  diem: 'chart',
  yeu: 'heart',
  nha: 'home',
  khoe: 'health',
  mo: 'star',
  ban: 'users',
  tam: 'chat',
}

/**
 * Dấu chủ đề trên thẻ ước: vòng tròn nhỏ tô màu chủ đề + icon. `solid` = nền đặc chữ trắng (tờ ước ở trang chi tiết).
 * Chủ đề lạ -> null.
 */
export default function ThemeMark({ theme, size = 15, solid = false }: { theme: string; size?: number; solid?: boolean }) {
  if (!isThemeKey(theme)) return null
  const t = THEMES[theme]
  return (
    <span
      className={solid ? 'theme-mark solid' : 'theme-mark'}
      style={{ '--tm': t.color } as React.CSSProperties}
      role="img"
      aria-label={`Chủ đề: ${t.label}`}
      title={t.label}
    >
      <Icon name={THEME_ICON[theme]} size={size} />
    </span>
  )
}
