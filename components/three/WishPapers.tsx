'use client'
import { useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { anchorFor, tipFor } from '@/lib/tree'
import { useScene } from '@/store/useScene'
import { THEMES, THEME_KEYS } from '@/lib/themes'
import { MAX_RENDER_DESKTOP, MAX_RENDER_MOBILE } from '@/lib/wishes'
import { paperGeometry, paperTexture, swingAttribute, withPaperSwing } from '@/lib/paperMaterial'
import { useIsMobile } from './useIsMobile'

const STRING_LEN = 0.14
/** màu tờ ước ĐÃ THÀNH (Bảng Ước Thành) */
const GOLD = '#e8b53a'
const PW = 0.2
const PH = 0.28

// Tờ ước ĐÃ DUYỆT treo trên cây — CHỈ để ngắm, KHÔNG bấm đọc (đọc ở /dieu-uoc).
// Số tờ = stats.approved (/api/wishes/stats, chặn trần theo máy) -> cây không cần tải nội dung
// ước nào. Vị trí/màu tất định theo THỨ TỰ tờ (seed `p<i>`): ước mới chỉ thêm tờ, tờ cũ không nhảy.
// Lắc theo gió chạy trong vertex shader (lib/paperMaterial; đồng hồ chung cập nhật ở DecorPapers).
export default function WishPapers() {
  const approved = useScene((s) => s.stats?.approved ?? 0)
  // số ước đã thành (Hành trình) -> tô VÀNG ngần ấy tờ, rải đều khắp cây (tất định theo thứ tự tờ)
  const achieved = useScene((s) => s.stats?.achieved ?? 0)
  const mobile = useIsMobile()
  const count = Math.min(approved, mobile ? MAX_RENDER_MOBILE : MAX_RENDER_DESKTOP)

  const paperRef = useRef<THREE.InstancedMesh>(null)
  const stringRef = useRef<THREE.InstancedMesh>(null)
  const linkRef = useRef<THREE.InstancedMesh>(null)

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
          speed: 0.8 + (Math.abs(seed) % 0.4),
          amp: 0.14,
          color: THEMES[theme].color,
        }
      }),
    [count]
  )

  const swing = useMemo(() => swingAttribute(data), [data])
  const paperGeo = useMemo(() => {
    const g = paperGeometry(PW, PH, STRING_LEN)
    g.setAttribute('aSwing', swing)
    return g
  }, [swing])
  const stringGeo = useMemo(() => {
    const g = new THREE.PlaneGeometry(0.012, STRING_LEN)
    g.translate(0, -STRING_LEN / 2, 0)
    g.setAttribute('aSwing', swing)
    return g
  }, [swing])
  // Dây nối cành -> tờ giấy: trụ đơn vị, pivot ở ĐỈNH (y: 0 -> -1)
  const linkGeo = useMemo(() => {
    const g = new THREE.CylinderGeometry(0.006, 0.006, 1, 5, 1)
    g.translate(0, -0.5, 0)
    return g
  }, [])
  const paperMat = useMemo(
    () =>
      withPaperSwing(
        new THREE.MeshLambertMaterial({
          map: paperTexture(),
          side: THREE.DoubleSide,
          emissive: 0x7a0d1a,
          emissiveIntensity: 0.35,
        }),
        true,
        'wish'
      ),
    []
  )
  const stringMat = useMemo(
    () => withPaperSwing(new THREE.MeshBasicMaterial({ color: 0x7a4a2a, side: THREE.DoubleSide }), false, 'wish-str'),
    []
  )

  useLayoutEffect(() => {
    const paper = paperRef.current
    const string = stringRef.current
    const link = linkRef.current
    if (!paper || !string || !link || count === 0) return
    const col = new THREE.Color()
    const m = new THREE.Object3D()
    const down = new THREE.Vector3(0, -1, 0)
    const dir = new THREE.Vector3()
    const gold = Math.min(achieved, count)
    data.forEach((d, i) => {
      // tờ i vàng khi floor(i*gold/count) nhảy bậc ở i -> đúng `gold` tờ, cách đều nhau
      const isGold = gold > 0 && Math.floor(((i + 1) * gold) / count) !== Math.floor((i * gold) / count)
      paper.setColorAt(i, col.set(isGold ? GOLD : d.color))
      // tờ giấy + dây ngắn: ma trận TĨNH (lắc ở shader)
      m.position.copy(d.anchor)
      m.quaternion.identity()
      m.rotation.set(0, d.yaw, 0)
      m.scale.set(1, 1, 1)
      m.updateMatrix()
      paper.setMatrixAt(i, m.matrix)
      string.setMatrixAt(i, m.matrix)
      // dây nối: từ ngọn cành (tip) xuống điểm treo (anchor)
      dir.subVectors(d.anchor, d.tip)
      const len = Math.max(dir.length(), 0.001)
      m.position.copy(d.tip)
      m.quaternion.setFromUnitVectors(down, dir.normalize())
      m.scale.set(1, len, 1)
      m.updateMatrix()
      link.setMatrixAt(i, m.matrix)
    })
    paper.instanceMatrix.needsUpdate = true
    string.instanceMatrix.needsUpdate = true
    link.instanceMatrix.needsUpdate = true
    if (paper.instanceColor) paper.instanceColor.needsUpdate = true
    paper.computeBoundingSphere()
    if (paper.boundingSphere) paper.boundingSphere.radius += 0.5
    string.boundingSphere = paper.boundingSphere
    link.computeBoundingSphere()
  }, [data, count, achieved])

  if (count === 0) return null

  return (
    // key theo số tờ: InstancedMesh không tự nới bộ đệm khi count tăng -> dựng lại
    <group key={count}>
      <instancedMesh ref={linkRef} args={[linkGeo, undefined, count]}>
        <meshBasicMaterial color={0x6e4a2c} />
      </instancedMesh>
      <instancedMesh ref={stringRef} args={[stringGeo, stringMat, count]} />
      <instancedMesh ref={paperRef} args={[paperGeo, paperMat, count]} />
    </group>
  )
}
