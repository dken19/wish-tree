import { NextResponse } from 'next/server'
import { getSiteStats } from '@/lib/siteStatsServer'

export const runtime = 'nodejs'

// GET: số đếm toàn trang (SiteStats: tờ trên cây, chờ duyệt, đã thành, số bài tâm sự, suất Người Mở Lời).
// Số lưu sẵn ở meta/counters -> 1 read; thêm CDN 30s + memo instance 30s nên đa số lượt mở web = 0 read.
export async function GET() {
  const data = await getSiteStats()
  if (!data) return NextResponse.json({ error: 'Không đếm được' }, { status: 500 })
  return NextResponse.json(data, { headers: { 'Cache-Control': 's-maxage=30, stale-while-revalidate=120' } })
}
