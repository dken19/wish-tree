import type { Metadata } from 'next'
import ComposeView from './ComposeView'

export const metadata: Metadata = {
  title: 'Viết bài tâm sự',
  robots: { index: false },
}

export default function VietPage() {
  return <ComposeView />
}
