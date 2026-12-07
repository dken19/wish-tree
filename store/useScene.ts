'use client'
import { create } from 'zustand'
import type { Condition } from '@/lib/weather'
import type { AuthUser } from '@/lib/auth'
import type { SiteStats } from '@/lib/siteStats'

/** Số đếm toàn trang từ /api/stats (lib/siteStats): tờ trên cây, chờ duyệt, đã thành, số bài tâm sự… */
export type WishStats = SiteStats

type SceneState = {
  // Thời tiết: ngày/đêm theo giờ Việt Nam, nắng/mây/mưa random (DataBridge đặt)
  cond: Condition
  setCond: (cond: Condition) => void

  // Điều ước: cây chỉ treo SỐ tờ = stats.approved (không tải nội dung, không bấm đọc)
  /** Số đếm toàn trang (approved/pending/achieved/posts/pioneersLeft) — từ /api/stats. null = chưa tải. */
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
