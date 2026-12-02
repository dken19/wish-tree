'use client'
import dynamic from 'next/dynamic'
import DataBridge from './DataBridge'
import AuthBridge from './AuthBridge'
import SkyBackdrop from './ui/SkyBackdrop'
import WeatherPanel from './ui/WeatherPanel'
import WishCard from './ui/WishCard'
import Composer from './ui/Composer'
import NavDock from './ui/NavDock'
import Toast from './ui/Toast'
import Loader from './ui/Loader'
import WishStats from './ui/WishStats'

// Canvas chỉ render ở client (Three.js cần window)
const WishTreeCanvas = dynamic(() => import('./WishTreeCanvas'), {
  ssr: false,
  loading: () => null,
})

export default function HomeClient() {
  return (
    <>
      <SkyBackdrop />
      <div id="grain" />
      <WishTreeCanvas />
      <DataBridge />
      <AuthBridge />

      <div className="ui brand">
        <h1>Cây Ước Nguyện</h1>
        <p>Thả một điều ước vào gió</p>
        <WishStats />
      </div>

      <WeatherPanel />

      <div className="ui hint">
        Chạm <b>tờ giấy</b> để đọc. Mở <b>Menu</b> ở góc dưới để viết điều ước hoặc vào{' '}
        <b>Trải lòng</b> kể chuyện dài hơn.
      </div>

      <WishCard />
      <Composer />
      <NavDock />
      <Toast />
      <Loader />
    </>
  )
}
