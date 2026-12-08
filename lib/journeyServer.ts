// Server-only: Hành trình điều ước — báo người đồng hành, Bảng Ước Thành.
import 'server-only'
import { cache } from 'react'
import type { DocumentSnapshot, Firestore } from 'firebase-admin/firestore'
import { getAdminDb, isAdminConfigured } from './firebase.admin'
import { notify, type NotifType } from './notify'
import { isShareKey, privateWishPath } from './wishMeta'
import { millis, publicWish, type PublicWish } from './wishServer'
import { SEED_WISHES } from './wishes'

/** Tối đa số người đồng hành được báo mỗi lần (notify ghi 50/lô). */
const MAX_NOTIFY = 400

/** Đường dẫn trang điều ước (riêng tư -> link bí mật). */
export function wishHref(d: DocumentSnapshot): string {
  const key = d.get('shareKey')
  return d.get('status') === 'private' && isShareKey(key) ? privateWishPath(key) : `/dieu-uoc/${d.get('no') ?? ''}`
}

/**
 * Báo mọi người đang đồng hành một điều ước (bắn-rồi-quên, không ném lỗi).
 * `key` -> id thông báo cố định theo người nhận (vd mỗi chặng 1 thông báo, bấm đi bấm lại không spam).
 */
export async function notifyFollowers(
  db: Firestore,
  wish: DocumentSnapshot,
  type: Extract<NotifType, 'wish-step' | 'wish-achieved'>,
  text: string,
  key: string
): Promise<void> {
  try {
    const snap = await wish.ref.collection('follows').where('on', '==', true).limit(MAX_NOTIFY).get()
    const owner = wish.get('uid')
    const uids = snap.docs.map((d) => d.id).filter((u) => u !== owner)
    if (!uids.length) return
    const base = {
      type,
      actor: wish.get('author') ? String(wish.get('author')) : null,
      href: wishHref(wish),
      title: String(wish.get('text') ?? ''),
      text,
    }
    for (let i = 0; i < uids.length; i += 50)
      await notify(
        db,
        uids.slice(i, i + 50).map((uid) => ({ ...base, uid, key: `${key}__${uid}` }))
      )
  } catch (e) {
    console.warn('[notifyFollowers]', e)
  }
}

export type AchievedWish = PublicWish & { achievedAt: number }

/**
 * Bảng Ước Thành: các điều ước CÔNG KHAI đã "Đã đạt được", mới thành trước.
 * where progress== (đơn trường, không cần composite index) rồi lọc status + sort trong bộ nhớ.
 */
export const achievedWishes = cache(async (limit = 120): Promise<AchievedWish[]> => {
  if (!isAdminConfigured) {
    return SEED_WISHES.filter((w) => w.achieved).map((w) => ({
      id: w.id,
      no: w.no ?? null,
      text: w.text,
      image: w.image ?? null,
      theme: w.theme,
      author: w.author ?? null,
      createdAt: w.createdAt,
      commentCount: 0,
      verified: !!w.verified,
      achieved: true,
      reactions: w.reactions ?? {},
      skin: w.skin ?? null,
      frame: w.frame ?? null,
      steps: w.steps ?? [],
      followCount: w.followCount ?? 0,
      storyNo: null,
      achievedAt: 0,
    }))
  }
  try {
    const snap = await getAdminDb()!.collection('wishes').where('progress', '==', 'achieved').limit(600).get()
    return snap.docs
      .filter((d) => d.get('status') === 'approved' && !d.get('flagged'))
      .map((d) => ({ ...publicWish(d), achievedAt: millis(d.get('achievedAt')) }))
      .sort((a, b) => b.achievedAt - a.achievedAt)
      .slice(0, limit)
  } catch (e) {
    console.error('[achievedWishes]', e)
    return []
  }
})
