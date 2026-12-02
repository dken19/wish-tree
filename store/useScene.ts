'use client'
import { create } from 'zustand'
import type { Condition } from '@/lib/weather'
import type { Wish } from '@/lib/wishes'
import type { AuthUser } from '@/lib/auth'

export type WishStats = { approved: number; pending: number }

type SceneState = {
  // Thời tiết: ngày/đêm theo giờ Việt Nam, nắng/mây/mưa random (DataBridge đặt)
  cond: Condition
  setCond: (cond: Condition) => void

  // Điều ước
  wishes: Wish[]
  setWishes: (w: Wish[]) => void
  /** Ước vừa gửi (đã duyệt) -> treo ngay lên cây, không chờ tải lại. */
  addWish: (w: Wish) => void
  /** Sửa 1 ước trên cây sau khi mình thả cảm xúc / bình luận (cây không realtime -> tự cập nhật số). */
  patchWish: (id: string, patch: Partial<Wish>) => void
  openWish: Wish | null
  setOpenWish: (w: Wish | null) => void
  /** Số điều ước trên cây (approved) + đang chờ duyệt (pending) — từ /api/wishes/stats. null = chưa tải. */
  stats: WishStats | null
  setStats: (s: WishStats | null) => void
  /** Cộng tạm (optimistic) ngay sau khi gửi, trước lần poll kế tiếp. */
  bumpStats: (status: 'approved' | 'pending') => void

  // Đăng nhập (Google/Facebook) — null = ẩn danh
  user: AuthUser | null
  setUser: (u: AuthUser | null) => void

  // Điều hướng (menu dock)
  navOpen: boolean
  setNavOpen: (v: boolean) => void

  // UI
  composerOpen: boolean
  setComposerOpen: (v: boolean) => void
  toast: string | null
  toastId: number
  showToast: (msg: string) => void
  /** Canvas 3D đã dựng + vẽ khung hình đầu (WishTreeCanvas.onCreated). */
  sceneReady: boolean
  setSceneReady: (v: boolean) => void
  /** Màn hình tải (tranh) đã mở xong. */
  loaded: boolean
  setLoaded: (v: boolean) => void
}

export const useScene = create<SceneState>((set) => ({
  cond: 'clear',
  setCond: (cond) => set({ cond }),

  wishes: [],
  setWishes: (w) =>
    // giữ ước vừa thêm tay nếu danh sách tải về (cache) chưa có nó
    set((s) => {
      const have = new Set(w.map((x) => x.id))
      return { wishes: [...s.wishes.filter((x) => x.local && !have.has(x.id)), ...w] }
    }),
  patchWish: (id, patch) =>
    set((s) => ({
      wishes: s.wishes.map((x) => (x.id === id ? { ...x, ...patch } : x)),
      openWish: s.openWish?.id === id ? { ...s.openWish, ...patch } : s.openWish,
    })),
  addWish: (w) => set((s) => ({ wishes: [{ ...w, local: true }, ...s.wishes.filter((x) => x.id !== w.id)] })),
  openWish: null,
  setOpenWish: (w) => set({ openWish: w }),
  stats: null,
  setStats: (st) => set({ stats: st }),
  bumpStats: (status) =>
    set((s) => (s.stats ? { stats: { ...s.stats, [status]: s.stats[status] + 1 } } : {})),

  user: null,
  setUser: (u) => set({ user: u }),

  navOpen: false,
  setNavOpen: (v) => set({ navOpen: v }),

  composerOpen: false,
  setComposerOpen: (v) => set({ composerOpen: v }),
  toast: null,
  toastId: 0,
  showToast: (msg) => set((s) => ({ toast: msg, toastId: s.toastId + 1 })),
  sceneReady: false,
  setSceneReady: (v) => set({ sceneReady: v }),
  loaded: false,
  setLoaded: (v) => set({ loaded: v }),
}))

export const useCondition = () => useScene((s) => s.cond)
