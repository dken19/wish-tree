import { NextResponse } from 'next/server'
import { getSiteStats } from '@/lib/siteStatsServer'

export const runtime = 'nodejs'

// GIỮ cho client cũ (tab mở từ trước bản /api/stats). Bản mới dùng /api/stats (chung 1 doc, 1 read).
export async function GET() {
  const s = await getSiteStats()
  return NextResponse.json(
    { count: s?.posts ?? 0, pioneersLeft: s?.pioneersLeft ?? 0 },
    { headers: { 'Cache-Control': 's-maxage=60, stale-while-revalidate=300' } }
  )
}
