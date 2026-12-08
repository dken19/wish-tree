import Icon, { type IconName } from './Icon'
import { THEMES, isThemeKey, type ThemeKey } from '@/lib/themes'
import { TOPICS, isTopicKey, type TopicKey } from '@/lib/forum'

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

/** Icon cho chủ đề bài Trải lòng (lib/forum TOPICS). */
const TOPIC_ICON: Record<TopicKey, IconName> = {
  'tam-su': 'chat',
  'tinh-yeu': 'heart',
  'gia-dinh': 'home',
  'hoc-tap': 'book',
  'cong-viec': 'briefcase',
  'ban-be': 'users',
  'chuyen-vat': 'smile',
}

export type MarkOpt = { key: string; label: string; color: string; icon: IconName }

/** Danh sách chủ đề điều ước / bài Trải lòng kèm icon (cho bộ lọc TopicFilter). */
export const THEME_OPTS: MarkOpt[] = (Object.keys(THEME_ICON) as ThemeKey[]).map((k) => ({ key: k, label: THEMES[k].label, color: THEMES[k].color, icon: THEME_ICON[k] }))
export const TOPIC_OPTS: MarkOpt[] = (Object.keys(TOPIC_ICON) as TopicKey[]).map((k) => ({ key: k, label: TOPICS[k].label, color: TOPICS[k].color, icon: TOPIC_ICON[k] }))

export function Mark({
  icon,
  label,
  color,
  size,
  solid,
  decorative = false,
}: {
  icon: IconName
  label: string
  color: string
  size: number
  solid: boolean
  /** đứng cạnh chữ tên chủ đề (bộ lọc) -> ẩn với trình đọc màn hình */
  decorative?: boolean
}) {
  return (
    <span
      className={solid ? 'theme-mark solid' : 'theme-mark'}
      style={{ '--tm': color } as React.CSSProperties}
      {...(decorative ? { 'aria-hidden': true } : { role: 'img', 'aria-label': `Chủ đề: ${label}`, title: label })}
    >
      <Icon name={icon} size={size} />
    </span>
  )
}

/**
 * Dấu chủ đề trên thẻ ước: vòng tròn nhỏ tô màu chủ đề + icon. `solid` = nền đặc chữ trắng (tờ ước ở trang chi tiết).
 * Chủ đề lạ -> null.
 */
export default function ThemeMark({ theme, size = 15, solid = false }: { theme: string; size?: number; solid?: boolean }) {
  if (!isThemeKey(theme)) return null
  return <Mark icon={THEME_ICON[theme]} label={THEMES[theme].label} color={THEMES[theme].color} size={size} solid={solid} />
}

/** Dấu chủ đề bài Trải lòng (vé bài ở /tam-su, "Đọc thêm", trang bài). Chủ đề lạ -> coi như Tâm sự. */
export function TopicMark({ topic, size = 15, solid = false }: { topic: string; size?: number; solid?: boolean }) {
  const k: TopicKey = isTopicKey(topic) ? topic : 'tam-su'
  return <Mark icon={TOPIC_ICON[k]} label={TOPICS[k].label} color={TOPICS[k].color} size={size} solid={solid} />
}
