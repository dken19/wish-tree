import type { Metadata } from 'next'
import GrovesView from './GrovesView'

export const metadata: Metadata = {
  title: 'Cây của tôi',
  description: 'Cây ước riêng cho nhóm của bạn: lớp học, gia đình, hội bạn, công ty. Chỉ người trong cây mới đọc được điều ước.',
  alternates: { canonical: '/cay-cua-toi' },
  robots: { index: false, follow: false },
}

export default function CayCuaToiPage() {
  return <GrovesView />
}
