// Chuông realtime (client): nghe doc `notifyPing/{uid}` (server chạm mỗi khi có thông báo mới, xem
// lib/notify). Chỉ gọi khi ĐÃ đăng nhập -> Firestore SDK chỉ tải cho người đăng nhập. Trả hàm huỷ.
import { loadDb } from './firebase.client'

export function watchNotifyPing(uid: string, onPing: () => void): () => void {
  let unsub: (() => void) | null = null
  let cancelled = false
  let first = true
  loadDb().then((x) => {
    if (cancelled || !x) return
    const { doc, onSnapshot } = x.fs
    unsub = onSnapshot(
      doc(x.db, 'notifyPing', uid),
      () => {
        // snapshot đầu = trạng thái sẵn có (bell đã tự tải lúc mở trang) -> bỏ qua
        if (first) return void (first = false)
        onPing()
      },
      (err) => console.warn('[notifyPing] lỗi nghe realtime, chỉ còn tải khi mở trang/tab', err)
    )
  })
  return () => {
    cancelled = true
    unsub?.()
  }
}
