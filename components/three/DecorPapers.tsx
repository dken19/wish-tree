'use client'
import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { windRef } from '@/lib/runtime'
import { TIPS, mulberry32 } from '@/lib/tree'
import { paperGeometry, paperTexture, paperUniforms, swingAttribute, withPaperSwing } from '@/lib/paperMaterial'
import { useIsMobile } from './useIsMobile'

const REDS = [0xc8203a, 0xd42e44, 0xb3172e, 0xdc4a5e]
const STRING_LEN = 0.12
const PW = 0.16
const PH = 0.22

// Giấy đỏ trang trí đung đưa theo gió (InstancedMesh, KHÔNG click được).
// Ma trận instance đặt 1 LẦN; lắc chạy trong vertex shader (lib/paperMaterial) -> 0 việc CPU mỗi khung.
export default function DecorPapers() {
  const isMobile = useIsMobile()
  const N = isMobile ? 55 : 130
  const paperRef = useRef<THREE.InstancedMesh>(null)
  const stringRef = useRef<THREE.InstancedMesh>(null)

  const data = useMemo(() => {
    const rng = mulberry32(0xdec0) // tất định: giấy không nhảy chỗ giữa các lần tải
    return Array.from({ length: N }, (_, i) => {
      const t = TIPS[i % TIPS.length]
      return {
        tip: new THREE.Vector3(
          t[0] + (rng() - 0.5) * 1.1,
          t[1] + (rng() - 0.2) * 0.7 - 0.1,
          t[2] + (rng() - 0.5) * 1.1
        ),
        yaw: rng() * Math.PI * 2,
        phase: rng() * Math.PI * 2,
        speed: 0.7 + rng() * 0.6,
        amp: 0.12 + rng() * 0.12,
        color: REDS[(rng() * REDS.length) | 0],
      }
    })
  }, [N])

  const swing = useMemo(() => swingAttribute(data), [data])
  const paperGeo = useMemo(() => {
    const g = paperGeometry(PW, PH, STRING_LEN)
    g.setAttribute('aSwing', swing)
    return g
  }, [swing])
  const stringGeo = useMemo(() => {
    const g = new THREE.PlaneGeometry(0.01, STRING_LEN)
    g.translate(0, -STRING_LEN / 2, 0)
    g.setAttribute('aSwing', swing)
    return g
  }, [swing])
  const paperMat = useMemo(
    () =>
      withPaperSwing(
        new THREE.MeshLambertMaterial({ map: paperTexture(), side: THREE.DoubleSide }),
        true,
        'decor'
      ),
    []
  )
  const stringMat = useMemo(
    () => withPaperSwing(new THREE.MeshBasicMaterial({ color: 0x7a4a2a, side: THREE.DoubleSide }), false, 'decor-str'),
    []
  )

  useLayoutEffect(() => {
    const paper = paperRef.current
    const string = stringRef.current
    if (!paper || !string) return
    const col = new THREE.Color()
    const m = new THREE.Object3D()
    data.forEach((d, i) => {
      m.position.copy(d.tip)
      m.rotation.set(0, d.yaw, 0)
      m.updateMatrix()
      paper.setMatrixAt(i, m.matrix)
      string.setMatrixAt(i, m.matrix)
      paper.setColorAt(i, col.setHex(d.color))
    })
    paper.instanceMatrix.needsUpdate = true
    string.instanceMatrix.needsUpdate = true
    if (paper.instanceColor) paper.instanceColor.needsUpdate = true
    // lắc trong shader -> bao cầu tính 1 lần từ ma trận tĩnh, nới thêm cho biên độ lắc
    paper.computeBoundingSphere()
    if (paper.boundingSphere) paper.boundingSphere.radius += 0.5
    string.boundingSphere = paper.boundingSphere
  }, [data])

  // đồng hồ + gió CHUNG cho mọi tờ giấy (cả WishPapers) — DecorPapers luôn được mount
  useFrame((state) => {
    paperUniforms.uTime.value = state.clock.elapsedTime
    paperUniforms.uWind.value = windRef.current
  })

  return (
    <group>
      <instancedMesh ref={stringRef} args={[stringGeo, stringMat, N]} />
      <instancedMesh ref={paperRef} args={[paperGeo, paperMat, N]} />
    </group>
  )
}
