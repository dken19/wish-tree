import { NextResponse } from 'next/server'
import { postDelta, statFields } from '@/lib/siteStatsServer'
import { FieldValue } from 'firebase-admin/firestore'
import { getAdminDb, isAdminConfigured } from '@/lib/firebase.admin'
import { rateLimit } from '@/lib/ratelimit'
import { counterRef, viewerFromRequest } from '@/lib/wishServer'
import {
  IMG_MAX,
  PAGE_SIZE,
  PIONEER_LIMIT,
  cleanBody,
  cleanTitle,
  isForumSort,
  isTopicKey,
  validatePost,
} from '@/lib/forum'
import { livePosts, pinFirst, postsCol, revalidatePost, summarize, syncWishStory } from '@/lib/forumServer'
import { badgeRef } from '@/lib/badgeServer'
import { getAdminBucket } from '@/lib/firebase.admin'
import { MAX_UPLOAD, deleteStorageFile, toWebp, uploadWebp, type WebpResult } from '@/lib/imageServer'
import { bestBadge, readStats } from '@/lib/badges'

export const runtime = 'nodejs'

function deny(status: number, error: string) {
  return NextResponse.json({ error }, { status })
}

// GET ?page=&topic=&sort=new|hot — danh sách bài đang hiện (ai cũng đọc). hot = có phản hồi gần nhất.
export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams
  const topic = sp.get('topic')
  const sort = isForumSort(sp.get('sort')) ? sp.get('sort') : 'new'
  const page = Math.max(1, Number(sp.get('page')) || 1)

  let items = await livePosts()
  if (isTopicKey(topic)) items = items.filter((p) => p.topic === topic)
  if (sort === 'hot') items = [...items].sort((a, b) => b.lastActivityAt - a.lastActivityAt)
  items = pinFirst(items)
  const total = items.length
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const slice = items.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE).map(summarize)
  return NextResponse.json(
    { items: slice, page, total, totalPages },
    {
      headers: {
        'Cache-Control': 'public, s-maxage=15, stale-while-revalidate=60',
      },
    }
  )
}

const IMG_PX = 1280
const IMG_Q = 74
/** Vercel giới hạn body 4,5 MB -> client thu nhỏ ảnh trước; tổng multipart tối đa ~4,4 MB. */
const MAX_BODY = 4.4 * 1024 * 1024

// POST { title, body, topic, anon, wishId? } — CHỈ người đăng nhập (strict), lọc từ, rate-limit theo uid.
// Kèm ảnh: multipart/form-data (cùng các field, `anon`='1', + tối đa IMG_MAX file `images`).
// Đăng ngay (giống điều ước của người đăng nhập); đủ 3 báo cáo thì tự ẩn chờ admin.
export async function POST(req: Request) {
  if (!isAdminConfigured) return deny(503, 'Máy chủ chưa cấu hình lưu trữ (Firebase Admin)')
  const viewer = await viewerFromRequest(req, true)
  if (!viewer) return deny(401, 'Đăng nhập để viết bài nhé')

  let b: Record<string, unknown> = {}
  let files: File[] = []
  try {
    if ((req.headers.get('content-type') ?? '').startsWith('multipart/form-data')) {
      if (Number(req.headers.get('content-length') ?? 0) > MAX_BODY)
        return deny(413, 'Ảnh lớn quá, bớt ảnh hoặc chọn ảnh nhỏ hơn nhé')
      const fd = await req.formData()
      const str = (k: string) => (typeof fd.get(k) === 'string' ? String(fd.get(k)) : undefined)
      b = {
        title: str('title'),
        body: str('body'),
        topic: str('topic'),
        anon: str('anon') === '1',
        wishId: str('wishId'),
      }
      files = fd.getAll('images').filter((f): f is File => typeof f !== 'string' && f.size > 0)
    } else {
      b = (await req.json().catch(() => ({}))) as Record<string, unknown>
    }
  } catch {
    return deny(400, 'Dữ liệu không hợp lệ')
  }
  if (files.length > IMG_MAX) return deny(400, `Tối đa ${IMG_MAX} ảnh mỗi bài`)
  const title = cleanTitle(b.title)
  const body = cleanBody(b.body)
  if (!isTopicKey(b.topic)) return deny(400, 'Chọn chủ đề cho bài nhé')
  const v = validatePost(title, body, { skipWords: viewer.admin })
  if (!v.ok) return deny(400, v.reason)
  const anon = b.anon === true && !viewer.admin

  if (!rateLimit(`post:${viewer.uid}`, 3, 30 * 60 * 1000).ok)
    return deny(429, 'Bạn vừa viết khá nhiều bài, nghỉ chút rồi quay lại nhé.')

  // ảnh: nén lại ở server (xoay EXIF, bỏ GPS, WebP) — kiểm tra hết TRƯỚC khi ghi gì
  const webps: WebpResult[] = []
  if (files.length) {
    if (!rateLimit(`post-img:${viewer.uid}`, 9, 60 * 60_000).ok)
      return deny(429, 'Bạn đã đăng nhiều ảnh quá, nghỉ chút rồi thử lại nhé')
    if (!getAdminBucket()) return deny(503, 'Máy chủ chưa cấu hình nơi lưu ảnh (Firebase Storage)')
    for (const f of files) {
      if (!f.type.startsWith('image/') || f.size > MAX_UPLOAD) return deny(400, 'Có ảnh không hợp lệ hoặc lớn quá')
      try {
        webps.push(
          await toWebp(Buffer.from(await f.arrayBuffer()), {
            max: IMG_PX,
            quality: IMG_Q,
          })
        )
      } catch {
        return deny(400, 'Không đọc được một ảnh, thử ảnh khác nhé')
      }
    }
  }

  const db = getAdminDb()!
  // CHỐNG ĐĂNG TRÙNG (bấm "Đăng" nhiều lần / mạng chậm bấm lại): cùng tài khoản + cùng tiêu đề + nội dung trong
  // 10 phút -> trả lại bài đã có thay vì tạo bài mới. Query 1 trường (uid) rồi lọc bộ nhớ -> khỏi composite index.
  const recent = await postsCol(db).where('uid', '==', viewer.uid).limit(30).get()
  const dup = recent.docs.find(
    (d) =>
      d.get('status') !== 'deleted' &&
      d.get('title') === title &&
      d.get('body') === body &&
      Date.now() - (d.get('createdAt')?.toMillis?.() ?? 0) < 10 * 60_000
  )
  if (dup) return NextResponse.json({ ok: true, id: dup.id, no: dup.get('no'), awarded: false, duplicate: true })
  // điều ước gắn kèm (tuỳ chọn): phải là ước CỦA CHÍNH người viết và đang công khai
  let wishLink: { wishId: string; wishNo: number } | null = null
  if (typeof b.wishId === 'string' && b.wishId) {
    if (!/^[\w-]{1,64}$/.test(b.wishId)) return deny(400, 'bad request')
    const w = await db.collection('wishes').doc(b.wishId).get()
    if (!w.exists || w.get('uid') !== viewer.uid || w.get('status') !== 'approved' || typeof w.get('no') !== 'number')
      return deny(400, 'Điều ước này không gắn được (chỉ ước công khai của bạn)')
    wishLink = { wishId: w.id, wishNo: w.get('no') }
  }
  const ref = postsCol(db).doc()
  // tải ảnh lên trước (cần id bài làm thư mục); ghi bài hỏng thì xoá ảnh
  const images: { url: string; w: number; h: number; path: string }[] = []
  try {
    for (const [i, w] of webps.entries()) {
      const path = `forum/${ref.id}/${i}.webp`
      images.push({ url: await uploadWebp(path, w.buf), w: w.w, h: w.h, path })
    }
  } catch (e) {
    console.error('[forum] upload image failed', e)
    await Promise.all(images.map((x) => deleteStorageFile(x.path)))
    return deny(502, 'Chưa tải ảnh lên được, thử lại nhé')
  }
  let no = 0
  let awarded = false
  try {
    await db.runTransaction(async (t) => {
      awarded = false
      const [c, bd] = await Promise.all([t.get(counterRef(db)), t.get(badgeRef(db, viewer.uid))])
      no = ((c.data()?.postNo as number | undefined) ?? 0) + 1
      // "Người Mở Lời": PIONEER_LIMIT tài khoản đầu tiên đăng bài (đếm meta/counters.pioneers)
      const pioneers = (c.data()?.pioneers as number | undefined) ?? 0
      const has = bd.exists && Boolean(bd.get('mo-loi'))
      if (!has && pioneers < PIONEER_LIMIT && !viewer.admin) awarded = true
      // + bộ đếm nhiệm vụ "Người Kể Chuyện" (stats.posts) trong cùng transaction
      t.set(
        badgeRef(db, viewer.uid),
        {
          stats: { posts: FieldValue.increment(1) },
          ...(awarded
            ? {
                'mo-loi': FieldValue.serverTimestamp(),
                pioneerNo: pioneers + 1,
              }
            : {}),
        },
        { merge: true }
      )
      t.set(
        counterRef(db),
        { postNo: no, ...(awarded ? { pioneers: pioneers + 1 } : {}), ...statFields(postDelta(null, 'live')) },
        { merge: true }
      )
      const stats = readStats(bd.get('stats'))
      stats.posts += 1
      const badge = viewer.admin ? null : bestBadge(stats, has || awarded)
      t.set(ref, {
        no,
        title,
        body,
        topic: b.topic,
        uid: viewer.uid,
        author: viewer.name,
        ...(viewer.photo ? { photo: viewer.photo } : {}),
        anon,
        ...(viewer.admin ? { staff: true } : {}),
        ...(wishLink ?? {}),
        ...(badge ? { badge } : {}),
        ...(images.length ? { images } : {}),
        status: 'live',
        replyCount: 0,
        hugCount: 0,
        reportCount: 0,
        createdAt: FieldValue.serverTimestamp(),
        lastActivityAt: FieldValue.serverTimestamp(),
      })
    })
  } catch (e) {
    await Promise.all(images.map((x) => deleteStorageFile(x.path)))
    throw e
  }
  if (wishLink) await syncWishStory(db, wishLink.wishId)
  revalidatePost(no, wishLink?.wishNo)
  return NextResponse.json({ ok: true, id: ref.id, no, awarded })
}
