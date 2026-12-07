import type { Metadata } from 'next'
import { Suspense } from 'react'
import PageShell from '@/components/ui/PageShell'
import { FORUM_NAME, FORUM_PATH } from '@/lib/forum'
import { livePosts, pinFirst, summarize } from '@/lib/forumServer'
import ForumView from './ForumView'
import { preloadSiteStats } from '@/lib/siteStats'
import { PostTicket } from './shared'

export const metadata: Metadata = {
  title: `${FORUM_NAME} — nơi kể chuyện, được lắng nghe`,
  description:
    'Góc tâm sự của Cây Ước Nguyện: viết bài dài kể chuyện tình yêu, gia đình, học tập, công việc… có thể đăng ẩn danh, nhận hồi âm và những cái ôm từ mọi người.',
  alternates: { canonical: FORUM_PATH },
}

// HTML server có sẵn 15 bài mới nhất (fallback của Suspense) -> Google / AI agent đọc được không cần JS.
export const revalidate = 120

export default async function TamSuPage() {
  preloadSiteStats() // suất Người Mở Lời (CTA): tải song song với JS
  const latest = pinFirst(await livePosts()).slice(0, 15).map(summarize)
  const fallback = (
    <PageShell title={FORUM_NAME} clock={false}>
      <h2 className="pg-count">Bài mới nhất</h2>
      <ol className="wl">
        {latest.map((p) => (
          <PostTicket key={p.id} p={p} />
        ))}
      </ol>
    </PageShell>
  )
  return (
    <Suspense fallback={fallback}>
      <ForumView />
    </Suspense>
  )
}
