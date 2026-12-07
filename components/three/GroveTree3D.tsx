'use client'
// CÂY CỦA TÔI — cây 3D THU NHỎ (khung ~300px) treo điều ước của nhóm. Dùng lại thân (Tree) + tán lá (Foliage)
// của cây trang chủ; tờ ước = InstancedMesh màu theo chủ đề, vị trí tất định theo id (anchorFor), lắc ở GPU.
// Nhẹ cho mobile: không bóng, dpr ≤1.5, KHÔNG chạy khung hình khi canvas ra khỏi màn hình / tab ẩn.
// Kéo ngang để xoay (touch-action: pan-y -> vuốt dọc vẫn cuộn trang); bấm tờ -> onPick(id).
import { Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, type ThreeEvent } from '@react-three/fiber'
import * as THREE from 'three'
import Tree from './Tree'
import Foliage from './Foliage'
import { anchorFor, tipFor } from '@/lib/tree'
import { THEMES, isThemeKey, type ThemeKey } from '@/lib/themes'
import { paperGeometry, paperTexture, paperUniforms, swingAttribute, withPaperSwing } from '@/lib/paperMaterial'
import { windRef } from '@/lib/runtime'
import { useIsMobile } from './useIsMobile'

const STRING_LEN = 0.16
const PW = 0.3
const PH = 0.42
const MAX = 120
/** tâm khung nhìn (giữa thân và tán) */
const TARGET = new THREE.Vector3(0, 2.9, 0)

type W = { id: string; theme: string }

function Papers({ wishes, active, onPick }: { wishes: W[]; active: string | null; onPick?: (id: string) => void }) {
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
            const anchor = anchorFor(w.id, theme)
            const seed = (anchor[0] * 53 + anchor[2] * 17) % (Math.PI * 2)
            return {
              id: w.id,
              anchor: new THREE.Vector3(...anchor),
              tip: new THREE.Vector3(...tipFor(theme)),
              yaw: seed,
              phase: Math.abs(seed) * 3,
              speed: 0.8 + (Math.abs(seed) % 0.4),
              amp: 0.14,
              color: THEMES[theme].color,
            }
          })
        : [],
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` gói đủ id + chủ đề của list
    [key]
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

export default function GroveTree3D({ wishes, active, onPick }: { wishes: W[]; active?: string | null; onPick?: (id: string) => void }) {
  const mobile = useIsMobile()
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
    const a = anchorFor(w.id, isThemeKey(w.theme) ? w.theme : 'mo')
    // camera ở +z: yaw sao cho điểm (x, z) sau khi xoay nằm ở hướng +z
    spin.current.focus = Math.atan2(-a[0], a[2])
  }, [active, wishes])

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
        camera={{ fov: 34, near: 0.5, far: 60, position: [0, 7.2, 16] }}
        onCreated={({ gl, camera }) => {
          gl.outputColorSpace = THREE.SRGBColorSpace
          camera.lookAt(TARGET)
        }}
        style={{ touchAction: 'pan-y' }}
      >
        <hemisphereLight args={[0xfff4dc, 0x4a5a3a, 1.25]} />
        <directionalLight position={[5, 9, 7]} intensity={1.9} color={0xfff1d6} />
        <directionalLight position={[-6, 4, -5]} intensity={0.45} color={0xb8d2ff} />
        <Turntable spin={spin}>
          <Suspense fallback={null}>
            <Tree />
            <Foliage />
          </Suspense>
          <Papers wishes={wishes} active={active ?? null} onPick={(id) => !dragged.current && onPick?.(id)} />
          {/* thảm cỏ đặc che bạnh gốc/rễ chìm dưới đất + quầng bóng mềm bên ngoài */}
          <mesh rotation-x={-Math.PI / 2} position-y={0.05}>
            <circleGeometry args={[2.7, 48]} />
            <meshStandardMaterial color={0x4d6b38} roughness={1} />
          </mesh>
          <mesh rotation-x={-Math.PI / 2} position-y={0.03}>
            <ringGeometry args={[2.6, 3.6, 48]} />
            <meshBasicMaterial color={0x1c3322} transparent opacity={0.22} depthWrite={false} />
          </mesh>
        </Turntable>
      </Canvas>
    </div>
  )
}
