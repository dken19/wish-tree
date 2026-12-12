// Server-only: giải mã + nén ảnh người dùng tải lên (sharp -> WebP) rồi lưu ảnh — dùng cho ảnh đại diện,
// ảnh đính kèm điều ước, ảnh bài Trải lòng.
// Nơi lưu: Vercel Blob (khi có BLOB_READ_WRITE_TOKEN — mặc định, gói miễn phí dùng được);
// không có thì dùng Firebase Storage (cần gói Blaze). `path` lưu trong Firestore để xoá về sau.
import 'server-only'
import { randomUUID } from 'node:crypto'
import sharp from 'sharp'
import { del, list, put } from '@vercel/blob'
import { getAdminBucket } from './firebase.admin'

/** Ảnh gốc tối đa nhận ở server (client đã thu nhỏ trước; Vercel giới hạn body 4,5 MB). */
export const MAX_UPLOAD = 4 * 1024 * 1024

export type WebpResult = { buf: Buffer; w: number; h: number }

const blobEnabled = () => !!process.env.BLOB_READ_WRITE_TOKEN

/** Có nơi lưu ảnh chưa (Vercel Blob hoặc Firebase Storage). */
export const isImageStorageConfigured = () => blobEnabled() || !!getAdminBucket()

/**
 * Nén lại ở SERVER (không tin file client): xoay theo EXIF, bỏ metadata (GPS…), WebP.
 * `square` = cắt vuông đúng cạnh (ảnh đại diện); không thì thu vào khung max×max, giữ tỉ lệ, không phóng to.
 * Ảnh hỏng / không phải ảnh -> ném lỗi.
 */
export async function toWebp(input: Buffer, opts: { max: number; square?: boolean; quality: number }): Promise<WebpResult> {
  const img = sharp(input, { limitInputPixels: 40_000_000, animated: false }).rotate()
  const resized = opts.square
    ? img.resize(opts.max, opts.max, { fit: 'cover', position: 'attention' })
    : img.resize(opts.max, opts.max, { fit: 'inside', withoutEnlargement: true })
  const { data, info } = await resized.webp({ quality: opts.quality, effort: 4 }).toBuffer({ resolveWithObject: true })
  return { buf: data, w: info.width, h: info.height }
}

/** Lưu WebP -> URL công khai. Mỗi ảnh 1 đường dẫn riêng, không ghi đè -> cache lâu thoải mái. */
export async function uploadWebp(path: string, buf: Buffer): Promise<string> {
  if (blobEnabled()) {
    const r = await put(path, buf, {
      access: 'public',
      contentType: 'image/webp',
      addRandomSuffix: false,
      allowOverwrite: true,
      cacheControlMaxAge: 31536000,
    })
    return r.url
  }
  const bucket = getAdminBucket()
  if (!bucket) throw new Error('storage-not-configured')
  const token = randomUUID()
  await bucket.file(path).save(buf, {
    resumable: false,
    contentType: 'image/webp',
    metadata: {
      cacheControl: 'public, max-age=31536000, immutable',
      metadata: { firebaseStorageDownloadTokens: token },
    },
  })
  return `https://firebasestorage.googleapis.com/v0/b/${bucket.name}/o/${encodeURIComponent(path)}?alt=media&token=${token}`
}

/** Xoá file (bỏ qua lỗi) — dọn ảnh cũ / ảnh của điều ước gửi hỏng. */
export async function deleteStorageFile(path: string) {
  try {
    if (blobEnabled()) await del(path)
    else await getAdminBucket()?.file(path).delete({ ignoreNotFound: true })
  } catch (e) {
    console.warn('[storage] chưa xoá được', path, e)
  }
}

/** Xoá mọi file dưới `prefix`, trừ `keep` (bỏ qua lỗi) — dọn ảnh đại diện cũ. */
export async function deleteStoragePrefix(prefix: string, keep?: string) {
  try {
    if (blobEnabled()) {
      const { blobs } = await list({ prefix, limit: 100 })
      const urls = blobs.filter((b) => b.pathname !== keep).map((b) => b.url)
      if (urls.length) await del(urls)
      return
    }
    const bucket = getAdminBucket()
    if (!bucket) return
    const [old] = await bucket.getFiles({ prefix })
    await Promise.all(old.filter((f) => f.name !== keep).map((f) => f.delete({ ignoreNotFound: true })))
  } catch (e) {
    console.warn('[storage] chưa xoá được thư mục', prefix, e)
  }
}
