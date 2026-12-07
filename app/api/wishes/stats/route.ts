import { NextResponse } from 'next/server'
import { getSiteStats } from '@/lib/siteStatsServer'

export const runtime = 'nodejs'

// GIỮ cho client cũ (tab mở từ trước bản /api/stats). Bản mới dùng /api/stats (chung 1 doc, 1 read).
export async function GET() {
  const s = await getSiteStats()
  if (!s) return NextResponse.json({ error: 'Không đếm được điều ước' }, { status: 500 })
  return NextResponse.json(
    { approved: s.approved, pending: s.pending, achieved: s.achieved },
    { headers: { 'Cache-Control': 's-maxage=30, stale-while-revalidate=60' } }
  )
}
