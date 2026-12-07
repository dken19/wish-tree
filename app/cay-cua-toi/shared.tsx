'use client'
// Mảnh dùng chung của CÂY CỦA TÔI (client): cổng đăng nhập, gọi API kèm token, dữ liệu mẫu bản dev.
import { useEffect, useState } from 'react'
import { getIdToken, signInGoogle, watchAuth, type AuthUser } from '@/lib/auth'
import { isFirebaseConfigured } from '@/lib/firebase.client'
import type { GroveDetail, GroveInvite, GroveSummary } from '@/lib/grove'

/** Bản dev chưa có Firebase: xem thử bằng dữ liệu mẫu (thao tác chỉ đổi trong bộ nhớ). */
export const DEMO = !isFirebaseConfigured && process.env.NODE_ENV !== 'production'
const DEMO_USER: AuthUser = { uid: 'demo', name: 'Người thử nghiệm', photo: null }

/** Trạng thái đăng nhập cho trang cần login: ready=false trong lúc Firebase kiểm phiên. */
export function useAuthGate() {
  const [user, setUser] = useState<AuthUser | null>(DEMO ? DEMO_USER : null)
  const [ready, setReady] = useState(DEMO || !isFirebaseConfigured)
  useEffect(() => {
    if (DEMO) return
    return watchAuth((u) => {
      setUser(u)
      setReady(true)
    })
  }, [])
  return { user, ready }
}

/** fetch kèm ID token; trả { ok, status, body }. */
export async function api<T = Record<string, unknown>>(url: string, init?: { method?: string; body?: unknown }) {
  const token = await getIdToken()
  const r = await fetch(url, {
    method: init?.method ?? 'GET',
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(init?.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    },
    ...(init?.body !== undefined ? { body: JSON.stringify(init.body) } : {}),
  })
  const body = (await r.json().catch(() => ({}))) as T & { error?: string }
  return { ok: r.ok, status: r.status, body }
}

export function LoginCard({ text }: { text: string }) {
  const [err, setErr] = useState('')
  if (!isFirebaseConfigured) return <p className="pg-status">Trang này cần cấu hình đăng nhập (Firebase) mới dùng được.</p>
  return (
    <div className="acc-login">
      <p>{text}</p>
      <button
        className="pg-btn primary"
        onClick={() =>
          signInGoogle().catch((e) => {
            const code = (e as { code?: string })?.code
            if (code !== 'auth/popup-closed-by-user' && code !== 'auth/cancelled-popup-request')
              setErr('Chưa đăng nhập được, thử lại nhé')
          })
        }
      >
        Tiếp tục với Google
      </button>
      {err && <p className="pg-status err">{err}</p>}
    </div>
  )
}

export async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text)
  } catch {
    const ta = document.createElement('textarea')
    ta.value = text
    ta.setAttribute('readonly', '')
    ta.style.position = 'fixed'
    ta.style.opacity = '0'
    document.body.appendChild(ta)
    ta.select()
    document.execCommand('copy')
    ta.remove()
  }
}

export function Avatar({ name, photo, size = 32 }: { name: string; photo: string | null; size?: number }) {
  return photo ? (
    // eslint-disable-next-line @next/next/no-img-element -- ảnh Google/Storage, kích thước nhỏ cố định
    <img className="gv-ava" src={photo} alt="" width={size} height={size} referrerPolicy="no-referrer" loading="lazy" />
  ) : (
    <span className="gv-ava gv-ava-letter" style={{ width: size, height: size, fontSize: size * 0.42 }} aria-hidden>
      {(name.trim()[0] ?? '?').toUpperCase()}
    </span>
  )
}

// ---------- dữ liệu mẫu (chỉ bản dev không Firebase) ----------
const T0 = Date.UTC(2026, 11, 6, 13)
export const DEMO_GROVES: GroveSummary[] = [
  { id: 'demo-12a1', name: 'Lớp 12A1 · Chuyên Hà Nội', desc: 'Cả lớp cùng ước trước kỳ thi tốt nghiệp', ownerName: 'Người thử nghiệm', memberCount: 6, wishCount: 5, role: 'owner', lastWishAt: T0, createdAt: T0 - 9 * 86400_000 },
  { id: 'demo-nha', name: 'Nhà mình', desc: '', ownerName: 'Mẹ Lan', memberCount: 4, wishCount: 2, role: 'member', lastWishAt: T0 - 3 * 86400_000, createdAt: T0 - 30 * 86400_000 },
]
export const DEMO_INVITES: GroveInvite[] = [{ id: 'demo-inv', groveId: 'demo-cty', groveName: 'Team Marketing 2027', fromName: 'Chị Hà', createdAt: T0 - 3600_000 }]
export function demoDetail(id: string): GroveDetail | null {
  const s = DEMO_GROVES.find((g) => g.id === id)
  if (!s) return null
  const names = ['Người thử nghiệm', 'Minh Anh', 'Quốc Bảo', 'Thu Trang', 'Đức Huy', 'Ngọc Mai']
  return {
    ...s,
    inviteCode: 'demoMaMoi123',
    members: names.slice(0, s.memberCount).map((n, i) => ({ uid: i ? `u${i}` : 'demo', name: n, photo: null, role: i ? 'member' : 'owner', joinedAt: T0 - (9 - i) * 86400_000, me: i === 0 })),
    wishes: [
      { id: 'w1', text: 'Mong cả lớp mình đều đỗ nguyện vọng 1, rồi hè này đi Sầm Sơn đủ 42 đứa.', theme: 'thi', author: 'Minh Anh', photo: null, hearts: 5, hearted: true, mine: false, createdAt: T0 },
      { id: 'w2', text: 'Ước Toán được 9 để bố mẹ đỡ lo, và để mình tự tin chọn ngành mình thích.', theme: 'diem', author: 'Người thử nghiệm', photo: null, hearts: 3, hearted: false, mine: true, createdAt: T0 - 5 * 3600_000 },
      { id: 'w3', text: 'Mong sau này mỗi đứa một nơi vẫn giữ nhóm chat này, Tết về là hẹn cà phê.', theme: 'ban', author: 'Thu Trang', photo: null, hearts: 6, hearted: true, mine: false, createdAt: T0 - 26 * 3600_000 },
      { id: 'w4', text: 'Chỉ mong mùa thi này cả lớp khoẻ, không ai ốm, ngủ đủ giấc.', theme: 'khoe', author: 'Đức Huy', photo: null, hearts: 2, hearted: false, mine: false, createdAt: T0 - 50 * 3600_000 },
      { id: 'w5', text: 'Ước cô chủ nhiệm bớt mệt, năm sau lại có một lớp ngoan như tụi mình.', theme: 'nha', author: 'Ngọc Mai', photo: null, hearts: 4, hearted: false, mine: false, createdAt: T0 - 80 * 3600_000 },
    ].slice(0, Math.max(2, s.wishCount)),
    createdAt: s.createdAt,
  }
}
