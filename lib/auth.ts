// Helper đăng nhập client (Google/Facebook) trên nền Firebase Auth (nạp lười, xem firebase.client).
// Server vẫn là nơi quyết định auto-approve: client chỉ lấy ID token rồi gửi kèm.
import type { User } from 'firebase/auth'
import { authIfLoaded, loadAuth } from './firebase.client'

export type AuthUser = {
  uid: string
  name: string
  photo: string | null
}

function toAuthUser(u: User | null): AuthUser | null {
  if (!u) return null
  return {
    uid: u.uid,
    name: u.displayName || u.email || 'Người ẩn danh',
    photo: u.photoURL ?? null,
  }
}

// Theo dõi trạng thái đăng nhập. Trả hàm hủy (no-op nếu chưa cấu hình).
export function watchAuth(cb: (u: AuthUser | null) => void): () => void {
  let unsub: (() => void) | null = null
  let cancelled = false
  loadAuth().then((a) => {
    if (cancelled) return
    if (!a) return cb(null)
    unsub = a.fa.onAuthStateChanged(a.auth, (u) => cb(toAuthUser(u)))
  })
  return () => {
    cancelled = true
    unsub?.()
  }
}

// Popup PHẢI mở đồng bộ trong cú bấm (Safari/iOS chặn popup sau `await`) -> nếu Auth đã nạp
// (AuthBridge nạp sẵn lúc vào trang) thì gọi signInWithPopup NGAY, không await gì trước đó.
async function signInWith(make: (fa: typeof import('firebase/auth')) => import('firebase/auth').AuthProvider) {
  const now = authIfLoaded()
  if (now) return void (await now.fa.signInWithPopup(now.auth, make(now.fa)))
  const a = await loadAuth()
  if (!a) throw new Error('Auth chưa cấu hình')
  await a.fa.signInWithPopup(a.auth, make(a.fa))
}

export function signInGoogle(): Promise<void> {
  return signInWith((fa) => new fa.GoogleAuthProvider())
}

export function signInFacebook(): Promise<void> {
  return signInWith((fa) => new fa.FacebookAuthProvider())
}

export async function signOutUser(): Promise<void> {
  const a = await loadAuth()
  if (a) await a.fa.signOut(a.auth)
}

// ID token để gửi kèm API; null nếu chưa đăng nhập. Chờ Auth khôi phục phiên (nạp lười
// -> gọi sớm có thể trước khi currentUser có giá trị).
export async function getIdToken(): Promise<string | null> {
  const a = await loadAuth()
  if (!a) return null
  await a.auth.authStateReady()
  return a.auth.currentUser ? a.auth.currentUser.getIdToken() : null
}

/**
 * Sau khi server đổi tên/ảnh (Admin SDK updateUser): nạp lại hồ sơ + ÉP làm mới ID token
 * (token cũ còn mang tên cũ tới 1 giờ -> điều ước/bình luận mới sẽ ghi tên cũ). Trả user mới.
 */
export async function refreshAuthUser(): Promise<AuthUser | null> {
  const u = (await loadAuth())?.auth.currentUser
  if (!u) return null
  await u.reload()
  await u.getIdToken(true)
  return toAuthUser(u)
}
