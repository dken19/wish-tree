'use client'
// CÂY CỦA TÔI — cây 3D THU NHỎ (khung ~300px) treo điều ước của nhóm. Cố ý KHÁC cây trang chủ: cây low-poly
// tạo bằng code (thân gấp khúc chia 3-4 cành, tán = các khối đa diện mặt phẳng, đứng trên đảo cỏ nhỏ).
// Dáng cây + tông lá TẤT ĐỊNH theo id nhóm (`seed`) -> mỗi nhóm một cây riêng, mở lại vẫn y nguyên.
// Tờ ước = InstancedMesh màu chủ đề treo dưới các khối tán, vị trí theo id ước; lắc ở GPU (lib/paperMaterial).
// Nhẹ cho mobile: 3 draw call cho cây, không bóng, dpr ≤1.5, KHÔNG vẽ khi canvas khuất / tab ẩn.
// Kéo ngang để xoay (touch-action: pan-y -> vuốt dọc vẫn cuộn trang); bấm tờ -> onPick(id).
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, type ThreeEvent } from '@react-three/fiber'
import * as THREE from 'three'
import { hashString, mulberry32 } from '@/lib/tree'
import { THEMES, isThemeKey, type ThemeKey } from '@/lib/themes'
import { paperGeometry, paperTexture, paperUniforms, swingAttribute, withPaperSwing } from '@/lib/paperMaterial'
import { windRef } from '@/lib/runtime'
import { useIsMobile } from './useIsMobile'

const STRING_LEN = 0.16
const PW = 0.3
const PH = 0.42
const MAX = 120
/** tâm khung nhìn (giữa thân và tán) */
const TARGET = new THREE.Vector3(0, 2.15, 0)

type W = { id: string; theme: string }

/** Tông lá: chọn theo seed (xanh non, xanh rêu, xanh lam ngọc, vàng thu nhạt, hồng đào). */
const LEAF_TONES: [number, number][] = [
  [0x5f9e4a, 0x9fd06a],
  [0x3f7a54, 0x7fb98a],
  [0x3f8a7a, 0x86c9b3],
  [0x8a9e3a, 0xd2c35a],
  [0xb8607a, 0xf0a8b8],
]

type Blob = { c: THREE.Vector3; r: number }
type Shape = { trunk: THREE.BufferGeometry; crown: THREE.BufferGeometry; blobs: Blob[] }

/** Dựng cây low-poly từ seed: thân + 3-4 cành (ống ít cạnh, flat shading), mỗi cành ôm 1-2 khối tán. */
function buildTree(seed: string): Shape {
  const rng = mulberry32(hashString(seed || 'grove'))
  const tubes: THREE.BufferGeometry[] = []
  const blobs: Blob[] = []
  const lean = (rng() - 0.5) * 0.5
  const fork = new THREE.Vector3(lean, 1.7 + rng() * 0.4, (rng() - 0.5) * 0.3)
  const trunk = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.1, 0),
    new THREE.Vector3(lean * 0.2 + (rng() - 0.5) * 0.15, 0.8, 0),
    fork,
  ])
  tubes.push(new THREE.TubeGeometry(trunk, 6, 0.26, 6, false))
  const n = 3 + Math.floor(rng() * 2)
  const a0 = rng() * Math.PI * 2
  for (let i = 0; i < n; i++) {
    const a = a0 + (i / n) * Math.PI * 2 + (rng() - 0.5) * 0.6
    const out = 0.9 + rng() * 0.7
    const up = 1.0 + rng() * 0.9
    const end = new THREE.Vector3(fork.x + Math.cos(a) * out, fork.y + up, fork.z + Math.sin(a) * out)
    const mid = fork.clone().lerp(end, 0.5).add(new THREE.Vector3(0, -0.15, 0))
    tubes.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([fork, mid, end]), 5, 0.13, 5, false))
    blobs.push({ c: end.clone().add(new THREE.Vector3(0, 0.35, 0)), r: 0.85 + rng() * 0.35 })
    if (rng() < 0.6) {
      const b = end.clone().add(new THREE.Vector3(Math.cos(a + 1.2) * 0.6, 0.6 + rng() * 0.3, Math.sin(a + 1.2) * 0.6))
      blobs.push({ c: b, r: 0.6 + rng() * 0.25 })
    }
  }
  // khối đỉnh giữa cho tán tròn đầy
  blobs.push({ c: new THREE.Vector3(fork.x, fork.y + 1.9 + rng() * 0.3, fork.z), r: 1.0 + rng() * 0.3 })

  // tán: icosahedron detail 1, nắn méo nhẹ (low-poly "đá cuội"), tô màu đỉnh theo độ cao (trên sáng, dưới tối)
  const [dark, light] = LEAF_TONES[Math.floor(rng() * LEAF_TONES.length)]
  const cDark = new THREE.Color(dark)
  const cLight = new THREE.Color(light)
  const parts: THREE.BufferGeometry[] = []
  let minY = Infinity
  let maxY = -Infinity
  blobs.forEach((b) => {
    minY = Math.min(minY, b.c.y - b.r)
    maxY = Math.max(maxY, b.c.y + b.r)
  })
  const col = new THREE.Color()
  blobs.forEach((b) => {
    const g = new THREE.IcosahedronGeometry(b.r, 1).toNonIndexed()
    const pos = g.attributes.position
    const colors = new Float32Array(pos.count * 3)
    const jitter = new Map<string, number>()
    for (let i = 0; i < pos.count; i++) {
      const k = `${pos.getX(i).toFixed(3)},${pos.getY(i).toFixed(3)},${pos.getZ(i).toFixed(3)}`
      if (!jitter.has(k)) jitter.set(k, 0.86 + rng() * 0.24) // cùng đỉnh -> cùng độ méo (không hở mặt)
      const j = jitter.get(k)!
      pos.setXYZ(i, pos.getX(i) * j + b.c.x, pos.getY(i) * j * 0.86 + b.c.y, pos.getZ(i) * j + b.c.z)
    }
    for (let f = 0; f < pos.count; f += 3) {
      // mỗi MẶT một màu (flat) theo độ cao trọng tâm + chút lệch -> tán lấp lánh kiểu low-poly
      const y = (pos.getY(f) + pos.getY(f + 1) + pos.getY(f + 2)) / 3
      const t = THREE.MathUtils.clamp((y - minY) / (maxY - minY), 0, 1)
      col.copy(cDark).lerp(cLight, Math.pow(t, 0.8) * 0.9 + rng() * 0.12)
      for (let v = 0; v < 3; v++) colors.set([col.r, col.g, col.b], (f + v) * 3)
    }
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    g.computeVertexNormals()
    parts.push(g)
  })
  return { trunk: merge(tubes.map((t) => t.toNonIndexed())), crown: merge(parts), blobs }
}

function merge(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const names = Object.keys(list[0].attributes)
  const out = new THREE.BufferGeometry()
  for (const name of names) {
    const size = list[0].attributes[name].itemSize
    const total = list.reduce((n, g) => n + g.attributes[name].count, 0)
    const arr = new Float32Array(total * size)
    let off = 0
    for (const g of list) {
      arr.set(g.attributes[name].array as Float32Array, off)
      off += g.attributes[name].count * size
    }
    out.setAttribute(name, new THREE.BufferAttribute(arr, size))
  }
  list.forEach((g) => g.dispose())
  out.computeVertexNormals()
  return out
}

/** Chỗ treo tờ ước (tất định theo id): điểm ở NỬA DƯỚI một khối tán -> dây rủ xuống. */
function hangFor(id: string, blobs: Blob[]) {
  const r = mulberry32(hashString(id))
  const b = blobs[Math.floor(r() * blobs.length)]
  const a = r() * Math.PI * 2
  const k = 0.55 + r() * 0.35
  const tip = new THREE.Vector3(b.c.x + Math.cos(a) * b.r * k, b.c.y - b.r * (0.45 + r() * 0.2), b.c.z + Math.sin(a) * b.r * k)
  const anchor = tip.clone().add(new THREE.Vector3(0, -(0.25 + r() * 0.35), 0))
  return { tip, anchor }
}

function GroveTreeMesh({ shape }: { shape: Shape }) {
  const bark = useMemo(() => new THREE.MeshStandardMaterial({ color: 0x7a5236, roughness: 0.95, flatShading: true }), [])
  const leaves = useMemo(() => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, flatShading: true }), [])
  const crown = useRef<THREE.Mesh>(null)
  // tán đung đưa rất nhẹ (chỉ xoay 1 mesh, không đụng đỉnh)
  useFrame((st) => {
    const m = crown.current
    if (!m) return
    const t = st.clock.elapsedTime
    m.rotation.z = Math.sin(t * 0.8) * 0.012
    m.rotation.x = Math.cos(t * 0.6) * 0.01
  })
  return (
    <>
      <mesh geometry={shape.trunk} material={bark} />
      <mesh ref={crown} geometry={shape.crown} material={leaves} />
    </>
  )
}

/** Đảo cỏ: trụ 9 cạnh mặt phẳng, mặt trên cỏ, thành đất. */
function Island() {
  const geo = useMemo(() => {
    const g = new THREE.CylinderGeometry(2.3, 1.7, 0.55, 9, 1).toNonIndexed()
    const pos = g.attributes.position
    const colors = new Float32Array(pos.count * 3)
    const grass = new THREE.Color(0x6f9a4a)
    const soil = new THREE.Color(0xa87c55)
    for (let f = 0; f < pos.count; f += 3) {
      const top = pos.getY(f) > 0.2 && pos.getY(f + 1) > 0.2 && pos.getY(f + 2) > 0.2
      const c = top ? grass : soil
      for (let v = 0; v < 3; v++) colors.set([c.r, c.g, c.b], (f + v) * 3)
    }
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    g.computeVertexNormals()
    g.translate(0, -0.32, 0)
    return g
  }, [])
  return (
    <mesh geometry={geo}>
      <meshStandardMaterial vertexColors roughness={1} flatShading />
    </mesh>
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
  const shape = useMemo(() => buildTree(seed), [seed])
  useEffect(
    () => () => {
      shape.trunk.dispose()
      shape.crown.dispose()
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
        camera={{ fov: 34, near: 0.5, far: 60, position: [0, 4.8, 10.5] }}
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
          <GroveTreeMesh shape={shape} />
          <Island />
          <Papers wishes={wishes} blobs={shape.blobs} active={active ?? null} onPick={(id) => !dragged.current && onPick?.(id)} />
        </Turntable>
      </Canvas>
    </div>
  )
}
