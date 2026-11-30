import { NextResponse } from 'next/server'
import { getAdminDb, isAdminConfigured } from '@/lib/firebase.admin'
import { postsCol } from '@/lib/forumServer'
import { counterRef } from '@/lib/wishServer'
import { PIONEER_LIMIT } from '@/lib/forum'

export const runtime = 'nodejs'

// GET: { count: số bài đang hiện, pioneersLeft: số suất huy hiệu Người Mở Lời còn lại } — menu + CTA /tam-su.
// count() aggregation (~1 read / 1000 doc) + CDN 60s + memo instance 60s.
const TTL = 60_000
let memo: { at: number; count: number; pioneersLeft: number } | null = null
const HEADERS = { 'Cache-Control': 's-maxage=60, stale-while-revalidate=300' }

export async function GET() {
  if (!isAdminConfigured) return NextResponse.json({ count: 0, pioneersLeft: PIONEER_LIMIT }, { headers: HEADERS })
  if (memo && Date.now() - memo.at < TTL) return NextResponse.json(memo, { headers: HEADERS })
  try {
    const db = getAdminDb()!
    const [snap, c] = await Promise.all([
      postsCol(db).where('status', '==', 'live').count().get(),
      counterRef(db).get(),
    ])
    const pioneers = (c.get('pioneers') as number | undefined) ?? 0
    memo = { at: Date.now(), count: snap.data().count, pioneersLeft: Math.max(0, PIONEER_LIMIT - pioneers) }
    return NextResponse.json(memo, { headers: HEADERS })
  } catch (e) {
    console.error('[forum/count] failed', e)
    return NextResponse.json({ count: memo?.count ?? 0, pioneersLeft: memo?.pioneersLeft ?? 0 }, { headers: HEADERS })
  }
}
