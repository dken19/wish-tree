// Khởi tạo Firebase client SDK. Mọi DỮ LIỆU đi qua API route (Admin SDK); điều ước trên cây KHÔNG
// realtime (tải lại trang là thấy). Client chỉ dùng Auth (đăng nhập) + Firestore DUY NHẤT để nghe doc
// `notifyPing/{uid}` (chuông thông báo realtime, chỉ khi đã đăng nhập). Cả hai NẠP LƯỜI bằng dynamic
// import (Auth ~36KB gz, Firestore ~170KB gz) -> không nằm trong JS ban đầu; người chưa đăng nhập không
// bao giờ tải Firestore. Thiếu env -> null -> seed.
// ĐỪNG import tĩnh (giá trị) từ 'firebase/firestore' | 'firebase/auth' ở client.
import { initializeApp, getApps, getApp, type FirebaseApp } from 'firebase/app'
import type { Auth } from 'firebase/auth'
import type { Firestore } from 'firebase/firestore'

const config = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
}

export const isFirebaseConfigured = Boolean(config.apiKey && config.projectId)

function getApp_(): FirebaseApp {
  return getApps().length ? getApp() : initializeApp(config)
}

type AuthMod = typeof import('firebase/auth')
type FirestoreMod = typeof import('firebase/firestore')

let authP: Promise<{ auth: Auth; fa: AuthMod } | null> | null = null

/** Auth client + module (nạp lười, 1 lần). null nếu chưa cấu hình Firebase. */
export function loadAuth() {
  if (!isFirebaseConfigured) return Promise.resolve(null)
  authP ??= import('firebase/auth').then((fa) => (authNow = { auth: fa.getAuth(getApp_()), fa }))
  return authP
}

let authNow: { auth: Auth; fa: AuthMod } | null = null
/** Auth ĐÃ nạp xong (đồng bộ) hoặc null. Dùng để mở popup đăng nhập NGAY trong cú bấm
 *  (Safari/iOS chặn popup mở sau một `await`). AuthBridge nạp sẵn lúc vào trang. */
export function authIfLoaded() {
  return authNow
}

let dbP: Promise<{ db: Firestore; fs: FirestoreMod } | null> | null = null
/** Firestore client + module (nạp lười, 1 lần) — CHỈ cho chuông realtime (lib/notifyPing). */
export function loadDb() {
  if (!isFirebaseConfigured) return Promise.resolve(null)
  dbP ??= import('firebase/firestore').then((fs) => ({ db: fs.getFirestore(getApp_()), fs }))
  return dbP
}
