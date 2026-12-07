'use client'
// CÂY CỦA TÔI — cây ước trên ĐẢO NỔI (khung ~340px) treo điều ước của nhóm. Cố ý KHÁC cây trang chủ: low-poly
// mặt phẳng dựng bằng code (./groveGeo): cây (thân thuôn, bạnh rễ, cành 2 tầng, tán nhiều khối), đảo (viền lượn,
// lớp đất, đáy đá nhọn, rễ/dây leo thòng), đá, cỏ, hoa, mảnh đá bay. Tất định theo id nhóm (`seed`).
// Tờ ước = InstancedMesh màu chủ đề treo dưới khối tán, vị trí theo id ước; lắc ở GPU (lib/paperMaterial).
// Nhẹ cho mobile: ~8 draw call, không bóng, không texture, dpr ≤1.5, ít cỏ/hoa hơn, KHÔNG vẽ khi khuất / tab ẩn.
// Kéo ngang để xoay (touch-action: pan-y -> vuốt dọc vẫn cuộn trang); bấm tờ -> onPick(id).
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, type ThreeEvent } from '@react-three/fiber'
import * as THREE from 'three'
import { buildGrove, hangFor, type Blob, type GroveShape } from './groveGeo'
import { THEMES, isThemeKey, type ThemeKey } from '@/lib/themes'
import { paperGeometry, paperTexture, paperUniforms, swingAttribute, withPaperSwing } from '@/lib/paperMaterial'
import { windRef } from '@/lib/runtime'
import { useIsMobile } from './useIsMobile'

const STRING_LEN = 0.16
const PW = 0.3
const PH = 0.42
const MAX = 120
/** tâm khung nhìn (giữa thân và tán) */
const TARGET = new THREE.Vector3(0, 1.25, 0)

type W = { id: string; theme: string }

const GRASS_GEO = (() => {
  const g = new THREE.ConeGeometry(0.045, 0.24, 3, 1)
  g.translate(0, 0.12, 0)
  return g
})()
const FLOWER_GEO = (() => {
  const g = new THREE.IcosahedronGeometry(0.055, 0)
  g.scale(1, 0.6, 1)
  return g
})()

function Instances({ items, geo }: { items: { m: THREE.Matrix4; color: THREE.Color }[]; geo: THREE.BufferGeometry }) {
  const ref = useRef<THREE.InstancedMesh>(null)
  useLayoutEffect(() => {
    const mesh = ref.current
    if (!mesh) return
    items.forEach((it, i) => {
      mesh.setMatrixAt(i, it.m)
      mesh.setColorAt(i, it.color)
    })
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    mesh.computeBoundingSphere()
  }, [items])
  if (!items.length) return null
  return (
    <instancedMesh ref={ref} args={[geo, undefined, items.length]}>
      <meshStandardMaterial roughness={0.9} flatShading />
    </instancedMesh>
  )
}

/** Cây + đảo nổi: bồng bềnh lên xuống, tán đung đưa, mảnh đá bay chao nhẹ. */
function IslandScene({ shape, children }: { shape: GroveShape; children: React.ReactNode }) {
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, flatShading: true, side: THREE.DoubleSide }), [])
  const leafMat = useMemo(() => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, flatShading: true }), [])
  const root = useRef<THREE.Group>(null)
  const crown = useRef<THREE.Mesh>(null)
  const floaters = useRef<(THREE.Mesh | null)[]>([])
  useFrame((st) => {
    const t = st.clock.elapsedTime
    if (root.current) root.current.position.y = Math.sin(t * 0.7) * 0.08
    if (crown.current) {
      crown.current.rotation.z = Math.sin(t * 0.8) * 0.012
      crown.current.rotation.x = Math.cos(t * 0.6) * 0.01
    }
    shape.floaters.forEach((f, i) => {
      const m = floaters.current[i]
      if (!m) return
      m.position.set(f.pos.x, f.pos.y + Math.sin(t * 0.9 + f.phase) * 0.14, f.pos.z)
      m.rotation.y = t * 0.15 + f.phase
    })
  })
  return (
    <group ref={root}>
      <mesh geometry={shape.island} material={mat} />
      <mesh geometry={shape.rocks} material={mat} />
      <mesh geometry={shape.wood} material={mat} />
      <mesh ref={crown} geometry={shape.crown} material={leafMat} />
      <Instances items={shape.tufts} geo={GRASS_GEO} />
      <Instances items={shape.flowers} geo={FLOWER_GEO} />
      {shape.floaters.map((f, i) => (
        <mesh
          key={i}
          ref={(m) => {
            floaters.current[i] = m
          }}
          geometry={f.geo}
          material={mat}
          position={f.pos}
        />
      ))}
      {children}
    </group>
  )
}

function Papers({ wishes, blobs, active, onPick }: { wishes: W[]; blobs: Blob[]; active: string | null; onPick?: (id: string) => void }) {
  const list = wishes.slice(0, MAX)
  const count = list.length
  const paperRef = useRef<THREE.InstancedMesh>(null)
  const stringRef = useRef<THREE.InstancedMesh>(null)
  const linkRef = useRef<THREE.InstancedMesh>(null)

  const key = list.map((w) => w.id + w.theme).join('|')
  const data = useMemo(
    () =>
      key
        ? key.split('|').map((_, i) => {
            const w = list[i]
            const theme: ThemeKey = isThemeKey(w.theme) ? w.theme : 'mo'
            const { tip, anchor } = hangFor(w.id, blobs)
            const seed = (anchor.x * 53 + anchor.z * 17) % (Math.PI * 2)
            return {
              id: w.id,
              anchor,
              tip,
              yaw: seed,
              phase: Math.abs(seed) * 3,
              speed: 0.8 + (Math.abs(seed) % 0.4),
              amp: 0.14,
              color: THEMES[theme].color,
            }
          })
        : [],
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` gói đủ id + chủ đề của list
    [key, blobs]
  )

  const swing = useMemo(() => swingAttribute(data), [data])
  const paperGeo = useMemo(() => {
    const g = paperGeometry(PW, PH, STRING_LEN)
    g.setAttribute('aSwing', swing)
    return g
  }, [swing])
  const stringGeo = useMemo(() => {
    const g = new THREE.PlaneGeometry(0.014, STRING_LEN)
    g.translate(0, -STRING_LEN / 2, 0)
    g.setAttribute('aSwing', swing)
    return g
  }, [swing])
  const linkGeo = useMemo(() => {
    const g = new THREE.CylinderGeometry(0.008, 0.008, 1, 5, 1)
    g.translate(0, -0.5, 0)
    return g
  }, [])
  const paperMat = useMemo(
    () =>
      withPaperSwing(
        new THREE.MeshLambertMaterial({ map: paperTexture(), side: THREE.DoubleSide, emissive: 0x5a0a14, emissiveIntensity: 0.3 }),
        true,
        'grove'
      ),
    []
  )
  const stringMat = useMemo(
    () => withPaperSwing(new THREE.MeshBasicMaterial({ color: 0x7a4a2a, side: THREE.DoubleSide }), false, 'grove-str'),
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
    data.forEach((d, i) => {
      const on = d.id === active
      // tờ đang xem (khớp băng trượt) to hơn + sáng hơn
      paper.setColorAt(i, col.set(d.color).multiplyScalar(on ? 1.35 : 1))
      m.position.copy(d.anchor)
      m.quaternion.identity()
      m.rotation.set(0, d.yaw, 0)
      const s = on ? 1.55 : 1
      m.scale.set(s, s, s)
      m.updateMatrix()
      paper.setMatrixAt(i, m.matrix)
      m.scale.set(1, 1, 1)
      m.updateMatrix()
      string.setMatrixAt(i, m.matrix)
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
    if (paper.boundingSphere) paper.boundingSphere.radius += 0.6
    string.boundingSphere = paper.boundingSphere
    link.computeBoundingSphere()
  }, [data, count, active])

  if (count === 0) return null
  const pick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation()
    const i = e.instanceId
    if (onPick && i !== undefined && data[i]) onPick(data[i].id)
  }
  return (
    <group key={count}>
      <instancedMesh ref={linkRef} args={[linkGeo, undefined, count]}>
        <meshBasicMaterial color={0x6e4a2c} />
      </instancedMesh>
      <instancedMesh ref={stringRef} args={[stringGeo, stringMat, count]} />
      <instancedMesh
        ref={paperRef}
        args={[paperGeo, paperMat, count]}
        onClick={pick}
        onPointerOver={() => onPick && (document.body.style.cursor = 'pointer')}
        onPointerOut={() => (document.body.style.cursor = '')}
      />
    </group>
  )
}

/** Xoay cả cây: tự quay chậm + kéo ngang; xoay hướng tờ đang chọn về phía người xem. */
function Turntable({ spin, children }: { spin: React.RefObject<{ yaw: number; vel: number; drag: boolean; focus: number | null }>; children: React.ReactNode }) {
  const ref = useRef<THREE.Group>(null)
  useFrame((state, dt) => {
    const s = spin.current
    const g = ref.current
    if (!g) return
    paperUniforms.uTime.value = state.clock.elapsedTime
    paperUniforms.uWind.value = windRef.current
    if (!s.drag) {
      if (s.focus !== null) {
        // quay ngắn nhất tới hướng tờ đang chọn
        let d = s.focus - s.yaw
        d = Math.atan2(Math.sin(d), Math.cos(d))
        s.yaw += d * Math.min(1, dt * 3)
        if (Math.abs(d) < 0.002) s.focus = null
      } else {
        s.vel *= Math.pow(0.04, dt) // quán tính sau khi thả tay
        s.yaw += (0.12 + s.vel) * dt
      }
    }
    g.rotation.y = s.yaw
  })
  return <group ref={ref}>{children}</group>
}

export default function GroveTree3D({
  seed,
  wishes,
  active,
  onPick,
}: {
  /** id nhóm: quyết định dáng + tông lá */
  seed: string
  wishes: W[]
  active?: string | null
  onPick?: (id: string) => void
}) {
  const mobile = useIsMobile()
  const shape = useMemo(() => buildGrove(seed, mobile), [seed, mobile])
  useEffect(
    () => () => {
      ;[shape.wood, shape.crown, shape.island, shape.rocks, ...shape.floaters.map((f) => f.geo)].forEach((g) => g.dispose())
    },
    [shape]
  )
  const wrap = useRef<HTMLDivElement>(null)
  const [visible, setVisible] = useState(true)
  const spin = useRef({ yaw: 0.4, vel: 0, drag: false, focus: null as number | null })
  const drag = useRef<{ x: number; t: number; moved: boolean } | null>(null)
  // lần chạm vừa rồi có kéo xoay không (click của R3F tới SAU pointerup -> không dựa vào drag.current)
  const dragged = useRef(false)

  // chỉ vẽ khi canvas đang trong màn hình và tab đang mở -> không tốn pin khi cuộn xuống đọc ước
  useEffect(() => {
    const el = wrap.current
    if (!el) return
    let inView = true
    const sync = () => setVisible(inView && document.visibilityState === 'visible')
    const io = new IntersectionObserver(([e]) => {
      inView = e.isIntersecting
      sync()
    })
    io.observe(el)
    document.addEventListener('visibilitychange', sync)
    return () => {
      io.disconnect()
      document.removeEventListener('visibilitychange', sync)
    }
  }, [])

  // tờ đang chọn -> xoay cây cho tờ đó quay ra trước
  useEffect(() => {
    if (!active) return
    const w = wishes.find((x) => x.id === active)
    if (!w) return
    const { anchor: a } = hangFor(w.id, shape.blobs)
    // camera ở +z: yaw sao cho điểm (x, z) sau khi xoay nằm ở hướng +z
    spin.current.focus = Math.atan2(-a.x, a.z)
  }, [active, wishes, shape])

  return (
    <div
      ref={wrap}
      className="gv-3d"
      onPointerDown={(e) => {
        drag.current = { x: e.clientX, t: performance.now(), moved: false }
        dragged.current = false
      }}
      onPointerMove={(e) => {
        const d = drag.current
        if (!d) return
        const dx = e.clientX - d.x
        if (!d.moved && Math.abs(dx) < 4) return
        d.moved = true
        dragged.current = true
        spin.current.drag = true
        spin.current.focus = null
        const now = performance.now()
        const k = (dx / (wrap.current?.clientWidth || 300)) * Math.PI * 1.6
        spin.current.yaw += k
        spin.current.vel = (k / Math.max(1, now - d.t)) * 1000 * 0.35
        d.x = e.clientX
        d.t = now
      }}
      onPointerUp={() => {
        drag.current = null
        spin.current.drag = false
      }}
      onPointerCancel={() => {
        drag.current = null
        spin.current.drag = false
      }}
    >
      <Canvas
        frameloop={visible ? 'always' : 'never'}
        dpr={[1, mobile ? 1.5 : 2]}
        gl={{ antialias: !mobile, alpha: true, toneMapping: THREE.ACESFilmicToneMapping, powerPreference: 'low-power' }}
        camera={{ fov: 34, near: 0.5, far: 60, position: [0, 4.2, 13.2] }}
        onCreated={({ gl, camera }) => {
          gl.outputColorSpace = THREE.SRGBColorSpace
          camera.lookAt(TARGET)
        }}
        style={{ touchAction: 'pan-y' }}
      >
        <hemisphereLight args={[0xfff4dc, 0x9a8a68, 1.25]} />
        <directionalLight position={[5, 9, 7]} intensity={2.1} color={0xfff1d6} />
        <directionalLight position={[-6, 4, -5]} intensity={0.45} color={0xb8d2ff} />
        <Turntable spin={spin}>
          <IslandScene shape={shape}>
            <Papers wishes={wishes} blobs={shape.blobs} active={active ?? null} onPick={(id) => !dragged.current && onPick?.(id)} />
          </IslandScene>
        </Turntable>
      </Canvas>
    </div>
  )
}
