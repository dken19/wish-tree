import type { Metadata } from 'next'
import ComposeView from './ComposeView'
import { preloadSiteStats } from '@/lib/siteStats'

export const metadata: Metadata = {
  title: 'Viết bài tâm sự',
  robots: { index: false },
}

export default function VietPage() {
  preloadSiteStats() // suất Người Mở Lời: tải song song với JS
  return <ComposeView />
}
