'use client'
import { useEffect } from 'react'
import { randomDayWeather, randomWind } from '@/lib/weather'
import { phaseFromUrl, skyPhase } from '@/lib/skyPhase'
import { windRef } from '@/lib/runtime'
import { useScene } from '@/store/useScene'
import { loadSiteStats } from '@/lib/siteStats'

// Cầu nối dữ liệu (render rỗng): số điều ước (cây treo đúng ngần ấy tờ) + thời tiết (giờ VN + random).
// Cây KHÔNG tải nội dung điều ước (không bấm đọc trên cây) -> không tốn lượt đọc Firestore cho từng ước.
export default function DataBridge() {
  const setCond = useScene((s) => s.setCond)
  const setStats = useScene((s) => s.setStats)

  // Số đếm toàn trang (tờ trên cây, chờ duyệt, số bài tâm sự ở menu…): 1 request /api/stats dùng chung
  // (trang chủ đã preload -> tải song song với JS). Poll 60s, chỉ khi tab đang hiện (đỡ pin + lượt đọc).
  useEffect(() => {
    let alive = true
    async function fetchStats(fresh: boolean) {
      if (document.visibilityState !== 'visible') return
      const s = await loadSiteStats(fresh)
      if (alive && s) setStats(s) // lỗi -> giữ số cũ
    }
    const onVisible = () => fetchStats(true)
    fetchStats(false)
    const id = setInterval(onVisible, 60 * 1000)
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      alive = false
      clearInterval(id)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [setStats])

  // Thời tiết: đêm theo giờ Việt Nam (skyPhase, ?sky= để xem thử), ban ngày nắng/mây/mưa random,
  // đổi ngẫu nhiên mỗi 15 phút. Kiểm tra mốc giờ mỗi phút (chuyển đêm <-> ngày đúng giờ).
  useEffect(() => {
    let day = randomDayWeather()
    let rolledAt = Date.now()
    function apply() {
      if (Date.now() - rolledAt > 15 * 60_000) {
        day = randomDayWeather()
        rolledAt = Date.now()
      }
      // ?wx=clear|cloud|rain|night để xem thử (QA / chụp màn hình)
      const wx = new URLSearchParams(location.search).get('wx')
      const forced = wx === 'clear' || wx === 'cloud' || wx === 'rain' || wx === 'night' ? wx : null
      const cond = forced ?? ((phaseFromUrl() ?? skyPhase()) === 'night' ? 'night' : day)
      windRef.target = randomWind(cond)
      setCond(cond)
    }
    apply()
    const id = setInterval(apply, 60_000)
    return () => clearInterval(id)
  }, [setCond])

  return null
}
