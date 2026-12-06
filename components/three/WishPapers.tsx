'use client'
import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { anchorFor, tipFor } from '@/lib/tree'
import { windRef } from '@/lib/runtime'
import { useScene } from '@/store/useScene'
import { THEMES, THEME_KEYS } from '@/lib/themes'
import { MAX_RENDER_DESKTOP, MAX_RENDER_MOBILE } from '@/lib/wishes'
import { useIsMobile } from './useIsMobile'

const STRING_LEN = 0.14
const PW = 0.2
const PH = 0.28

// Tờ ước ĐÃ DUYỆT treo trên cây — CHỈ để ngắm, KHÔNG bấm đọc (đọc ở /dieu-uoc).
// Số tờ = stats.approved (/api/wishes/stats, chặn trần theo máy) -> cây không cần tải nội dung
// ước nào. Vị trí/màu tất định theo THỨ TỰ tờ (seed `p<i>`): ước mới chỉ thêm tờ, tờ cũ không nhảy.
export default function WishPapers() {
  const approved = useScene((s) => s.stats?.approved ?? 0)
  const mobile = useIsMobile()
  const count = Math.min(approved, mobile ? MAX_RENDER_MOBILE : MAX_RENDER_DESKTOP)

  const paperRef = useRef<THREE.InstancedMesh>(null)
  const stringRef = useRef<THREE.InstancedMesh>(null)
  const linkRef = useRef<THREE.InstancedMesh>(null)

  const paperGeo = useMemo(() => {
    const g = new THREE.PlaneGeometry(PW, PH)
    g.translate(0, -(STRING_LEN + PH / 2), 0)
    return g
  }, [])
  const stringGeo = useMemo(() => {
    const g = new THREE.PlaneGeometry(0.012, STRING_LEN)
    g.translate(0, -STRING_LEN / 2, 0)
    return g
  }, [])
  // Dây nối cành -> tờ giấy: trụ đơn vị, pivot ở ĐỈNH (y: 0 -> -1)
  const linkGeo = useMemo(() => {
    const g = new THREE.CylinderGeometry(0.006, 0.006, 1, 5, 1)
    g.translate(0, -0.5, 0)
    return g
  }, [])
  // Vị trí + nhịp lắc tất định cho từng điều ước
  const data = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => {
        const theme = THEME_KEYS[i % THEME_KEYS.length]
        const anchor = anchorFor(`p${i}`, theme)
        const tip = tipFor(theme)
        const seed = (anchor[0] * 53 + anchor[2] * 17) % (Math.PI * 2)
        return {
          anchor: new THREE.Vector3(...anchor),
          tip: new THREE.Vector3(...tip),
          yaw: seed,
          phase: Math.abs(seed) * 3,
          swing: 0.8 + (Math.abs(seed) % 0.4),
          color: THEMES[theme].color,
        }
      }),
    [count]
  )

  useLayoutEffect(() => {
    const paper = paperRef.current
    if (!paper || count === 0) return
    const col = new THREE.Color()
    data.forEach((d, i) => paper.setColorAt(i, col.set(d.color)))
    if (paper.instanceColor) paper.instanceColor.needsUpdate = true

    // Dây nối: từ ngọn cành (tip) xuống điểm treo (anchor) — tĩnh
    const link = linkRef.current
    if (link) {
      const m = new THREE.Object3D()
      const down = new THREE.Vector3(0, -1, 0)
      const dir = new THREE.Vector3()
      data.forEach((d, i) => {
        dir.subVectors(d.anchor, d.tip)
        const len = Math.max(dir.length(), 0.001)
        m.position.copy(d.tip)
        m.quaternion.setFromUnitVectors(down, dir.clone().normalize())
        m.scale.set(1, len, 1)
        m.updateMatrix()
        link.setMatrixAt(i, m.matrix)
      })
      link.instanceMatrix.needsUpdate = true
    }
  }, [data, count])

  const dummy = useMemo(() => new THREE.Object3D(), [])
  useFrame((state) => {
    const t = state.clock.elapsedTime
    const wind = windRef.current
    const paper = paperRef.current
    const string = stringRef.current
    if (!paper || !string) return
    for (let i = 0; i < data.length; i++) {
      const d = data[i]
      const sw = 0.14 * wind * Math.sin(t * d.swing + d.phase)
      dummy.position.copy(d.anchor)
      dummy.rotation.set(sw * 0.6, d.yaw, sw)
      dummy.updateMatrix()
      paper.setMatrixAt(i, dummy.matrix)
      string.setMatrixAt(i, dummy.matrix)
    }
    paper.instanceMatrix.needsUpdate = true
    string.instanceMatrix.needsUpdate = true
  })

  if (count === 0) return null

  return (
    <group>
      {/* Dây nối cành -> giấy (cố định, tạo liên kết với cành) */}
      <instancedMesh ref={linkRef} args={[linkGeo, undefined, count]}>
        <meshBasicMaterial color={0x6e4a2c} />
      </instancedMesh>
      <instancedMesh ref={stringRef} args={[stringGeo, undefined, count]}>
        <meshBasicMaterial color={0x7a4a2a} side={THREE.DoubleSide} />
      </instancedMesh>
      <instancedMesh ref={paperRef} args={[paperGeo, undefined, count]}>
        <meshLambertMaterial
          color={0xffffff}
          side={THREE.DoubleSide}
          emissive={0x7a0d1a}
          emissiveIntensity={0.35}
        />
      </instancedMesh>
    </group>
  )
}
