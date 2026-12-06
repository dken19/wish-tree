import { NextResponse } from 'next/server'
import { latestWishes } from '@/lib/agentContent'

export const runtime = 'nodejs'

// GET: vài điều ước MỚI TREO (approved) cho dải "Vừa treo" ở trang chủ — chỉ số, chủ đề, lời ước (cắt ngắn).
// Rẻ: ≤8 lượt đọc / phút / instance (memo) + CDN 60s -> không tăng theo số người xem.
const N = 8
const TTL = 60_000
const HEADERS = { 'Cache-Control': 's-maxage=60, stale-while-revalidate=300' }

type Item = { no: number; text: string; theme: string }
let memo: { at: number; items: Item[] } | null = null

const clip = (s: string, n: number) => {
  const t = s.replace(/\s+/g, ' ').trim()
  return t.length > n ? `${t.slice(0, n - 1).trimEnd()}…` : t
}

export async function GET() {
  if (memo && Date.now() - memo.at < TTL) return NextResponse.json({ items: memo.items }, { headers: HEADERS })
  const list = await latestWishes(N)
  const items = list
    .filter((w): w is typeof w & { no: number } => typeof w.no === 'number')
    .map((w) => ({ no: w.no, text: clip(w.text, 110), theme: w.theme }))
  if (items.length) memo = { at: Date.now(), items }
  return NextResponse.json({ items }, { headers: HEADERS })
}
