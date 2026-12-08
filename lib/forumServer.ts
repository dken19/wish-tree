// Server-only: đọc/ghi "Gốc Cây Tâm Sự" (collection `forumPosts`). Mọi đọc/ghi qua Admin SDK.
import 'server-only'
import { cache } from 'react'
import { revalidatePath } from 'next/cache'
import { FieldValue, type DocumentSnapshot, type Firestore } from 'firebase-admin/firestore'
import { getAdminDb, isAdminConfigured } from './firebase.admin'
import { millis } from './wishServer'
import { adminDisplayName } from './adminAuth'
import { isStickerKey } from './stickers'
import { IMG_MAX, excerpt, isBadgeKey, type PostImage, postPath, FORUM_PATH, type ForumPost, type ForumPostSummary, type ForumReply } from './forum'

export const postsCol = (db: Firestore) => db.collection('forumPosts')

/** Doc bài -> JSON công khai. KHÔNG trả uid; bài ẩn danh không trả tên/ảnh. */
export function publicPost(d: DocumentSnapshot): ForumPost {
  const x = d.data() ?? {}
  const anon = Boolean(x.anon)
  return {
    id: d.id,
    no: typeof x.no === 'number' ? x.no : 0,
    title: String(x.title ?? ''),
    body: String(x.body ?? ''),
    topic: String(x.topic ?? ''),
    author: anon ? null : x.staff ? adminDisplayName() : String(x.author ?? 'Người dùng'),
    photo: anon || x.staff || !x.photo ? null : String(x.photo),
    replyCount: typeof x.replyCount === 'number' ? x.replyCount : 0,
    hugCount: typeof x.hugCount === 'number' ? x.hugCount : 0,
    badge: !anon && isBadgeKey(x.badge) ? x.badge : null,
    createdAt: millis(x.createdAt),
    lastActivityAt: millis(x.lastActivityAt) || millis(x.createdAt),
    wishNo: typeof x.wishNo === 'number' ? x.wishNo : null,
    pinned: Boolean(x.pinned),
    images: readImages(x.images),
  }
}

function readImages(v: unknown): PostImage[] {
  if (!Array.isArray(v)) return []
  return v
    .filter((i) => i && typeof i.url === 'string' && typeof i.w === 'number' && typeof i.h === 'number')
    .slice(0, IMG_MAX)
    .map((i) => ({ url: String(i.url), w: i.w, h: i.h }))
}

/** Bài ghim lên đầu (giữ nguyên thứ tự còn lại) — gọi SAU khi lọc chủ đề + sắp xếp, TRƯỚC khi chia trang. */
export const pinFirst = <T extends { pinned: boolean }>(xs: T[]): T[] => [
  ...xs.filter((p) => p.pinned),
  ...xs.filter((p) => !p.pinned),
]

export function summarize(p: ForumPost): ForumPostSummary {
  const { body, images, ...rest } = p
  return { ...rest, excerpt: excerpt(body), imageCount: images.length }
}

export function publicReply(d: DocumentSnapshot, viewerUid: string | null): ForumReply {
  const x = d.data() ?? {}
  const anon = Boolean(x.anon)
  return {
    id: d.id,
    text: String(x.text ?? ''),
    sticker: isStickerKey(x.sticker) ? x.sticker : null,
    author: x.staff ? adminDisplayName() : anon ? null : String(x.author ?? 'Người dùng'),
    photo: anon || x.staff || !x.photo ? null : String(x.photo),
    op: Boolean(x.op),
    staff: Boolean(x.staff),
    badge: !anon && !x.staff && isBadgeKey(x.badge) ? x.badge : null,
    createdAt: millis(x.createdAt),
    mine: Boolean(viewerUid && viewerUid === x.uid),
  }
}

/**
 * Bài đang hiện, mới nhất trước. Đọc tối đa `cap` bài theo createdAt (index 1 trường, KHÔNG cần
 * composite index) rồi lọc status/chủ đề trong bộ nhớ — đủ cho vài nghìn bài đầu; lớn hơn thì
 * thêm index (status, createdAt) và query thẳng.
 */
const LIST_CAP = 800
let memo: { at: number; items: ForumPost[] } | null = null

/**
 * CHỈ `npm run dev` + máy chưa có khoá Firebase Admin: đọc bài mẫu từ `.dev-preview/forum.json`
 * (gitignore, kéo từ Firestore bằng tay) để xem giao diện Trải lòng ở local. Production luôn trả [].
 */
async function devPreviewPosts(): Promise<ForumPost[]> {
  if (process.env.NODE_ENV !== 'development') return []
  try {
    const { readFile } = await import('node:fs/promises')
    const raw = JSON.parse(await readFile(`${process.cwd()}/.dev-preview/forum.json`, 'utf8')) as Record<string, unknown>[]
    return raw.map((x) => {
      const ts = { toMillis: () => Date.parse(String(x.createdAt)) || Date.now() }
      return publicPost({ id: String(x.id), data: () => ({ ...x, createdAt: ts, lastActivityAt: ts }) } as unknown as DocumentSnapshot)
    })
  } catch {
    return []
  }
}

export async function livePosts(): Promise<ForumPost[]> {
  if (!isAdminConfigured) return devPreviewPosts()
  if (memo && Date.now() - memo.at < 15_000) return memo.items
  const snap = await postsCol(getAdminDb()!).orderBy('createdAt', 'desc').limit(LIST_CAP).get()
  const items = snap.docs.filter((d) => d.get('status') === 'live').map(publicPost)
  memo = { at: Date.now(), items }
  return items
}
export const dropListMemo = () => {
  memo = null
}

/** Bài #no nếu đang hiện (ẩn/xoá -> null => 404). */
export const getPostByNo = cache(async (no: number): Promise<ForumPost | null> => {
  if (!isAdminConfigured) return (await devPreviewPosts()).find((p) => p.no === no) ?? null
  const snap = await postsCol(getAdminDb()!).where('no', '==', no).limit(2).get()
  const d = snap.docs.find((x) => x.get('status') === 'live')
  if (!d) return null
  const p = publicPost(d)
  // điều ước gắn kèm: đọc lại lúc dựng trang, chỉ hiện khi còn CÔNG KHAI (approved)
  const wishId = d.get('wishId')
  if (typeof wishId === 'string' && wishId) {
    const w = await getAdminDb()!.collection('wishes').doc(wishId).get()
    p.wish =
      w.exists && w.get('status') === 'approved' && typeof w.get('no') === 'number'
        ? { no: w.get('no'), text: String(w.get('text') ?? ''), theme: String(w.get('theme') ?? '') }
        : null
    if (!p.wish) p.wishNo = null
  }
  return p
})

/**
 * Lưu sẵn `storyNo` (bài Trải lòng ĐANG HIỆN mới nhất gắn ước) lên doc điều ước -> trang ước + danh sách
 * /dieu-uoc hiện nhãn "Câu chuyện" mà không phải đọc forumPosts. Gọi sau mọi lần bài gắn ước được
 * đăng / xoá / ẩn / hiện lại. 1 query 1 trường (`wishId`) + 1 ghi; lỗi chỉ log.
 */
export async function syncWishStory(db: Firestore, wishId: unknown) {
  if (typeof wishId !== 'string' || !wishId) return
  try {
    const snap = await postsCol(db).where('wishId', '==', wishId).limit(20).get()
    const nos = snap.docs.filter((d) => d.get('status') === 'live').map((d) => d.get('no')).filter((n) => typeof n === 'number')
    const ref = db.collection('wishes').doc(wishId)
    await ref.update({ storyNo: nos.length ? Math.max(...nos) : FieldValue.delete() })
  } catch (e) {
    console.warn('[syncWishStory]', e)
  }
}

/**
 * Trang bài là ISR -> gọi sau mỗi lần đổi nội dung/trạng thái/phản hồi.
 * `wishNo`: số điều ước gắn kèm -> làm mới luôn trang ước (thẻ "Câu chuyện phía sau" hiện/ẩn theo bài).
 */
export function revalidatePost(no: unknown, wishNo?: unknown) {
  dropListMemo()
  try {
    revalidatePath(FORUM_PATH)
    if (typeof no === 'number' && no > 0) revalidatePath(postPath(no))
    if (typeof wishNo === 'number' && wishNo > 0) revalidatePath(`/dieu-uoc/${wishNo}`)
  } catch (e) {
    console.warn('[revalidatePost]', e)
  }
}

/** "Đọc thêm" cuối bài: ≤n bài đang hiện, CÙNG CHỦ ĐỀ trước rồi bài mới nhất (dùng memo livePosts). */
export async function relatedPosts(no: number, topic: string, n = 4): Promise<ForumPost[]> {
  const others = (await livePosts().catch(() => [] as ForumPost[])).filter((x) => x.no !== no)
  return [...others.filter((x) => x.topic === topic), ...others.filter((x) => x.topic !== topic)].slice(0, n)
}
