// Server-only: CÂY CỦA TÔI (xem lib/grove) — đọc cây, kiểm thành viên, mã người dùng, lời mời.
import 'server-only'
import { randomBytes, randomInt } from 'node:crypto'
import { FieldValue, type DocumentSnapshot, type Firestore } from 'firebase-admin/firestore'
import { millis, type Viewer } from './wishServer'
import {
  CODE_ALPHABET,
  type GroveDetail,
  type GroveInvite,
  type GroveMember,
  type GrovePreview,
  type GroveRole,
  type GroveSummary,
  type GroveWish,
  GROVE_LIMITS,
} from './grove'

export const groveRef = (db: Firestore, id: string) => db.collection('groves').doc(id)

/** Mã link mời: 12 ký tự base64url (không đoán được). Đổi mã = link cũ hết hiệu lực. */
export const newInviteCode = () => randomBytes(9).toString('base64url')

export const isLiveGrove = (d: DocumentSnapshot) => d.exists && d.get('status') === 'live'

export function memberUids(d: DocumentSnapshot): string[] {
  const v = d.get('memberUids')
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []
}

export const isMember = (d: DocumentSnapshot, uid: string) => isLiveGrove(d) && memberUids(d).includes(uid)
export const roleOf = (d: DocumentSnapshot, uid: string): GroveRole => (d.get('ownerUid') === uid ? 'owner' : 'member')

export function summary(d: DocumentSnapshot, uid: string): GroveSummary {
  return {
    id: d.id,
    name: String(d.get('name') ?? ''),
    desc: String(d.get('desc') ?? ''),
    ownerName: String(d.get('ownerName') ?? ''),
    memberCount: Number(d.get('memberCount') ?? 0),
    wishCount: Number(d.get('wishCount') ?? 0),
    role: roleOf(d, uid),
    lastWishAt: millis(d.get('lastWishAt')),
    createdAt: millis(d.get('createdAt')),
  }
}

export function preview(d: DocumentSnapshot): GrovePreview {
  return {
    id: d.id,
    name: String(d.get('name') ?? ''),
    desc: String(d.get('desc') ?? ''),
    ownerName: String(d.get('ownerName') ?? ''),
    memberCount: Number(d.get('memberCount') ?? 0),
  }
}

/** Trang cây đầy đủ cho THÀNH VIÊN (gọi sau khi đã kiểm isMember). */
export async function detail(db: Firestore, d: DocumentSnapshot, viewer: Viewer): Promise<GroveDetail> {
  const [mSnap, wSnap] = await Promise.all([
    d.ref.collection('members').limit(GROVE_LIMITS.members).get(),
    d.ref.collection('wishes').orderBy('createdAt', 'desc').limit(GROVE_LIMITS.wishesShown).get(),
  ])
  // tim của mình trên các ước đang hiện: 1 getAll (≤300 doc nhỏ)
  const heartRefs = wSnap.docs.map((w) => w.ref.collection('hearts').doc(viewer.uid))
  const hearts = heartRefs.length ? await db.getAll(...heartRefs) : []
  const members: GroveMember[] = mSnap.docs
    .map((m) => ({
      uid: m.id,
      name: String(m.get('name') ?? 'Thành viên'),
      photo: typeof m.get('photo') === 'string' ? m.get('photo') : null,
      role: (m.get('role') === 'owner' ? 'owner' : 'member') as GroveRole,
      joinedAt: millis(m.get('joinedAt')),
      me: m.id === viewer.uid,
    }))
    .sort((a, b) => (a.role === b.role ? a.joinedAt - b.joinedAt : a.role === 'owner' ? -1 : 1))
  const wishes: GroveWish[] = wSnap.docs.map((w, i) => ({
    id: w.id,
    text: String(w.get('text') ?? ''),
    theme: String(w.get('theme') ?? ''),
    author: String(w.get('author') ?? 'Thành viên'),
    photo: typeof w.get('photo') === 'string' ? w.get('photo') : null,
    hearts: Math.max(0, Number(w.get('hearts') ?? 0)),
    hearted: hearts[i]?.exists ?? false,
    mine: w.get('uid') === viewer.uid,
    createdAt: millis(w.get('createdAt')),
  }))
  return {
    id: d.id,
    name: String(d.get('name') ?? ''),
    desc: String(d.get('desc') ?? ''),
    ownerName: String(d.get('ownerName') ?? ''),
    memberCount: Number(d.get('memberCount') ?? members.length),
    wishCount: Number(d.get('wishCount') ?? wishes.length),
    role: roleOf(d, viewer.uid),
    inviteCode: String(d.get('inviteCode') ?? ''),
    members,
    wishes,
    createdAt: millis(d.get('createdAt')),
  }
}

/** Thêm viewer vào cây trong transaction (link mời / nhận lời mời). Trả lỗi dạng chuỗi nếu không được. */
export async function joinGrove(db: Firestore, gid: string, viewer: Viewer, check: (d: DocumentSnapshot) => string | null) {
  const ref = groveRef(db, gid)
  return db.runTransaction(async (t) => {
    const d = await t.get(ref)
    if (!isLiveGrove(d)) return { error: 'Cây này không còn nữa' as string }
    if (memberUids(d).includes(viewer.uid)) return { joined: false, grove: d }
    const why = check(d)
    if (why) return { error: why }
    if (memberUids(d).length >= GROVE_LIMITS.members) return { error: `Cây đã đủ ${GROVE_LIMITS.members} người` }
    t.update(ref, { memberUids: FieldValue.arrayUnion(viewer.uid), memberCount: FieldValue.increment(1) })
    t.set(ref.collection('members').doc(viewer.uid), {
      name: viewer.name,
      photo: viewer.photo,
      role: 'member',
      joinedAt: FieldValue.serverTimestamp(),
    })
    return { joined: true, grove: d }
  })
}

/** Lời mời đang chờ của viewer (theo uid + theo email đã xác minh). where == đơn trường, lọc status ở bộ nhớ. */
export async function pendingInvites(db: Firestore, viewer: Viewer): Promise<GroveInvite[]> {
  const col = db.collection('groveInvites')
  const snaps = await Promise.all([
    col.where('toUid', '==', viewer.uid).limit(50).get(),
    viewer.email ? col.where('toEmail', '==', viewer.email).limit(50).get() : null,
  ])
  const seen = new Set<string>()
  const out: GroveInvite[] = []
  for (const s of snaps)
    for (const d of s?.docs ?? []) {
      if (d.get('status') !== 'pending' || seen.has(d.id)) continue
      seen.add(d.id)
      out.push({
        id: d.id,
        groveId: String(d.get('groveId') ?? ''),
        groveName: String(d.get('groveName') ?? ''),
        fromName: String(d.get('fromName') ?? ''),
        createdAt: millis(d.get('createdAt')),
      })
    }
  return out.sort((a, b) => b.createdAt - a.createdAt)
}

/** Lời mời này có phải gửi cho viewer không (theo uid hoặc email đã xác minh). */
export const inviteIsFor = (inv: DocumentSnapshot, viewer: Viewer) =>
  inv.get('toUid') === viewer.uid || (!!viewer.email && inv.get('toEmail') === viewer.email)

/** Mã người dùng 8 ký tự của viewer — tạo lần đầu (userCodes/{code} -> uid, profiles/{uid}.code). */
export async function ensureUserCode(db: Firestore, uid: string): Promise<string> {
  const prof = db.collection('profiles').doc(uid)
  const cur = await prof.get()
  const have = cur.get('code')
  if (typeof have === 'string' && have.length === 8) return have
  for (let tries = 0; tries < 6; tries++) {
    const code = Array.from({ length: 8 }, () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]).join('')
    const ok = await db.runTransaction(async (t) => {
      const [c, p] = await Promise.all([t.get(db.collection('userCodes').doc(code)), t.get(prof)])
      const existing = p.get('code')
      if (typeof existing === 'string' && existing.length === 8) return existing as string
      if (c.exists) return null
      t.set(db.collection('userCodes').doc(code), { uid, createdAt: FieldValue.serverTimestamp() })
      t.set(prof, { code }, { merge: true })
      return code
    })
    if (ok) return ok
  }
  throw new Error('could not allocate user code')
}

export async function uidFromCode(db: Firestore, code: string): Promise<string | null> {
  const d = await db.collection('userCodes').doc(code).get()
  return d.exists && typeof d.get('uid') === 'string' ? d.get('uid') : null
}
