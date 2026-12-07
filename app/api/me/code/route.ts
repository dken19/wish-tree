import { NextResponse } from 'next/server'
import { getAdminDb, isAdminConfigured } from '@/lib/firebase.admin'
import { viewerFromRequest } from '@/lib/wishServer'
import { ensureUserCode } from '@/lib/groveServer'

export const runtime = 'nodejs'

// GET -> { code } : MÃ NGƯỜI DÙNG 8 ký tự của mình (tạo lần đầu) — đưa cho bạn bè để được mời vào Cây của tôi.
export async function GET(req: Request) {
  if (!isAdminConfigured) return NextResponse.json({ error: 'Máy chủ chưa cấu hình lưu trữ (Firebase Admin)' }, { status: 503 })
  const viewer = await viewerFromRequest(req)
  if (!viewer) return NextResponse.json({ error: 'Đăng nhập để xem mã của bạn nhé' }, { status: 401 })
  try {
    return NextResponse.json({ code: await ensureUserCode(getAdminDb()!, viewer.uid) })
  } catch (e) {
    console.error('[me/code]', e)
    return NextResponse.json({ error: 'Chưa tạo được mã, thử lại nhé' }, { status: 500 })
  }
}
