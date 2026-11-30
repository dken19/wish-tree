import { NextResponse } from 'next/server'
import { getAdminDb, isAdminConfigured } from '@/lib/firebase.admin'
import { counterRef, viewerFromRequest } from '@/lib/wishServer'
import { badgeRef } from '@/lib/badgeServer'
import { PIONEER_LIMIT, readStats } from '@/lib/badges'

export const runtime = 'nodejs'

// GET: huy hiệu + tiến độ nhiệm vụ CỦA người đăng nhập (trang cá nhân /tai-khoan).
// -> { stats, pioneer, pioneerNo, pioneersLeft } — client tự suy huy hiệu bằng lib/badges.
export async function GET(req: Request) {
  if (!isAdminConfigured)
    return NextResponse.json({ stats: readStats(null), pioneer: false, pioneerNo: null, pioneersLeft: PIONEER_LIMIT })
  const viewer = await viewerFromRequest(req)
  if (!viewer) return NextResponse.json({ error: 'Đăng nhập nhé' }, { status: 401 })
  const db = getAdminDb()!
  const [d, c] = await Promise.all([badgeRef(db, viewer.uid).get(), counterRef(db).get()])
  const pioneers = (c.get('pioneers') as number | undefined) ?? 0
  return NextResponse.json(
    {
      stats: readStats(d.get('stats')),
      pioneer: Boolean(d.get('mo-loi')),
      pioneerNo: typeof d.get('pioneerNo') === 'number' ? d.get('pioneerNo') : null,
      pioneersLeft: Math.max(0, PIONEER_LIMIT - pioneers),
    },
    { headers: { 'Cache-Control': 'private, no-store' } }
  )
}
