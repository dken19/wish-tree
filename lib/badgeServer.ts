// Server-only: đọc/ghi `badges/{uid}` (huy hiệu + bộ đếm nhiệm vụ). Xem lib/badges.
import 'server-only'
import { FieldValue, type Firestore } from 'firebase-admin/firestore'
import { bestBadge, readStats, type BadgeKey, type StatKey } from './badges'

export const badgeRef = (db: Firestore, uid: string) => db.collection('badges').doc(uid)

/** Huy hiệu hiện cạnh tên của 1 người; lỗi đọc -> null (không chặn việc ghi chính). */
export async function readBadge(db: Firestore, uid: string): Promise<BadgeKey | null> {
  try {
    const d = await badgeRef(db, uid).get()
    return d.exists ? bestBadge(readStats(d.get('stats')), Boolean(d.get('mo-loi'))) : null
  } catch {
    return null
  }
}

/** +1 bộ đếm nhiệm vụ (bắn-rồi-quên, KHÔNG ném lỗi). */
export async function bumpStat(db: Firestore, uid: string, key: StatKey): Promise<void> {
  try {
    await badgeRef(db, uid).set({ stats: { [key]: FieldValue.increment(1) } }, { merge: true })
  } catch (e) {
    console.warn('[bumpStat]', e)
  }
}
