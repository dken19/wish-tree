'use client'
import { useState } from 'react'

const check = () =>
  typeof window !== 'undefined' && (matchMedia('(pointer:coarse)').matches || window.innerWidth < 760)

// Phát hiện mobile/cảm ứng. Hook này CHỈ dùng trong cảnh 3D (Canvas nạp ssr:false) nên đọc
// đồng bộ ngay lần render đầu: trước đây mặc định false rồi mới đổi trong effect -> điện thoại
// dựng cỏ/lá/giấy cỡ DESKTOP một lượt rồi dựng lại bản nhẹ (tốn gấp đôi lúc tải) và shadow map
// đã cấp phát cỡ lớn. Đừng dùng hook này ở component có SSR (sẽ lệch hydrate).
export function useIsMobile(): boolean {
  const [mobile] = useState(check)
  return mobile
}
