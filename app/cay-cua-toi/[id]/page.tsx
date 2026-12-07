import type { Metadata } from 'next'
import GroveView from './GroveView'

// Cây KÍN: không đưa tên cây vào metadata/HTML server (người ngoài có link cũng không đọc được gì khi chưa đăng nhập).
export const metadata: Metadata = {
  title: 'Cây của tôi',
  description: 'Cây ước kín của một nhóm trên Cây Ước Nguyện. Chỉ thành viên mới đọc được điều ước.',
  robots: { index: false, follow: false },
}

export default async function GrovePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ moi?: string | string[] }>
}) {
  const { id } = await params
  const { moi } = await searchParams
  return <GroveView id={id} inviteCode={typeof moi === 'string' ? moi.slice(0, 40) : null} />
}
