import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { parseWishNo } from '@/lib/wishDetail'
import { FORUM_NAME, excerpt, postPath, stripFormat } from '@/lib/forum'
import { getPostByNo, relatedPosts, summarize } from '@/lib/forumServer'
import PostView from './PostView'

// ISR: dựng khi có người mở, giữ 2 phút; viết phản hồi / ẩn bài -> revalidatePost() làm mới ngay.
export const revalidate = 120
export async function generateStaticParams() {
  return []
}

type Props = { params: Promise<{ no: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const no = parseWishNo((await params).no)
  const p = no ? await getPostByNo(no) : null
  if (!p) return { title: 'Không tìm thấy bài', robots: { index: false } }
  const description = excerpt(p.body, 160)
  const url = postPath(p.no)
  return {
    title: `${p.title} · ${FORUM_NAME}`,
    description,
    alternates: { canonical: url },
    openGraph: {
      type: 'article',
      locale: 'vi_VN',
      siteName: 'Cây Ước Nguyện',
      url,
      title: p.title,
      description,
      publishedTime: p.createdAt ? new Date(p.createdAt).toISOString() : undefined,
    },
    twitter: { card: 'summary_large_image', title: p.title, description },
  }
}

export default async function PostPage({ params }: Props) {
  const no = parseWishNo((await params).no)
  const p = no ? await getPostByNo(no) : null
  if (!p) notFound()
  // "Đọc thêm" cuối bài: bài CÙNG CHỦ ĐỀ trước, thiếu thì bài mới nhất (livePosts có memo 15s -> gần như không tốn đọc)
  const related = (await relatedPosts(p.no, p.topic)).map(summarize)
  // JSON-LD DiscussionForumPosting: Google hiển thị bài diễn đàn ở mục "Thảo luận và diễn đàn"
  const ld = {
    '@context': 'https://schema.org',
    '@type': 'DiscussionForumPosting',
    headline: p.title,
    text: stripFormat(p.body),
    ...(p.images.length ? { image: p.images.map((i) => i.url) } : {}),
    inLanguage: 'vi-VN',
    url: `https://cayuocnguyen.io.vn${postPath(p.no)}`,
    datePublished: p.createdAt ? new Date(p.createdAt).toISOString() : undefined,
    author: { '@type': 'Person', name: p.author ?? 'Ẩn danh' },
    interactionStatistic: [
      { '@type': 'InteractionCounter', interactionType: 'https://schema.org/CommentAction', userInteractionCount: p.replyCount },
      { '@type': 'InteractionCounter', interactionType: 'https://schema.org/LikeAction', userInteractionCount: p.hugCount },
    ],
    isPartOf: { '@id': 'https://cayuocnguyen.io.vn/#website' },
  }
  // Breadcrumb: Google hiện "Cây Ước Nguyện › Gốc Cây Tâm Sự › …" thay vì URL trần
  const crumbs = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Cây Ước Nguyện', item: 'https://cayuocnguyen.io.vn/' },
      { '@type': 'ListItem', position: 2, name: FORUM_NAME, item: 'https://cayuocnguyen.io.vn/tam-su' },
      { '@type': 'ListItem', position: 3, name: p.title },
    ],
  }
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, '\\u003c') }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(crumbs).replace(/</g, '\\u003c') }} />
      <PostView post={p} related={related} />
    </>
  )
}
