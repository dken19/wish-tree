// CÂY CỦA TÔI — dựng hình (thuần three, không React) cho cây ước trên ĐẢO NỔI, kiểu low-poly mặt phẳng.
// Mọi thứ TẤT ĐỊNH theo seed (id nhóm): dáng cây, tông lá, viền đảo, đá, cỏ. Tính 1 lần lúc mount.
// Màu đặt theo TỪNG MẶT (vertex color, flatShading) -> chi tiết mà không cần texture, ít draw call.
import * as THREE from 'three'
import { hashString, mulberry32 } from '@/lib/tree'

export type Blob = { c: THREE.Vector3; r: number }
export type GroveShape = {
  /** thân + cành + rễ + dây leo dưới đáy đảo (vertex color) */
  wood: THREE.BufferGeometry
  /** tán lá (vertex color) */
  crown: THREE.BufferGeometry
  /** đảo: mặt cỏ + lớp đất + đáy đá (vertex color) */
  island: THREE.BufferGeometry
  /** đá rải trên đảo + mảnh đá bay quanh (vertex color) */
  rocks: THREE.BufferGeometry
  /** đá bay: tâm quỹ đạo để lắc riêng */
  floaters: { geo: THREE.BufferGeometry; pos: THREE.Vector3; phase: number }[]
  /** ngọn cỏ + hoa (instanced): ma trận + màu */
  tufts: { m: THREE.Matrix4; color: THREE.Color }[]
  flowers: { m: THREE.Matrix4; color: THREE.Color }[]
  blobs: Blob[]
}

const LEAF_TONES: [number, number][] = [
  [0x4f8f3e, 0xa8d86e], // xanh non
  [0x356e4a, 0x7fbf86], // xanh rêu
  [0x2f7f74, 0x8fd3bb], // xanh ngọc
  [0x7f8f2e, 0xe0cc5a], // vàng thu
  [0xa9506c, 0xf4b0c2], // hồng đào
  [0xb4542e, 0xf0a050], // đỏ phong
]

const SUN = new THREE.Vector3(0.5, 0.8, 0.35).normalize()
const TAU = Math.PI * 2

/** Ống THUÔN dọc đường cong (r0 -> r1), u nần nhẹ, màu vỏ theo từng mặt. */
function taperTube(curve: THREE.Curve<THREE.Vector3>, r0: number, r1: number, radial: number, segs: number, rng: () => number, base: THREE.Color) {
  const frames = curve.computeFrenetFrames(segs, false)
  const pts = curve.getPoints(segs)
  const pos: number[] = []
  const idx: number[] = []
  for (let i = 0; i <= segs; i++) {
    const t = i / segs
    const r = THREE.MathUtils.lerp(r0, r1, Math.pow(t, 0.8)) * (1 + (rng() - 0.5) * 0.12)
    for (let j = 0; j < radial; j++) {
      const a = (j / radial) * TAU
      const N = frames.normals[i]
      const B = frames.binormals[i]
      const P = pts[i]
      pos.push(P.x + (Math.cos(a) * N.x + Math.sin(a) * B.x) * r, P.y + (Math.cos(a) * N.y + Math.sin(a) * B.y) * r, P.z + (Math.cos(a) * N.z + Math.sin(a) * B.z) * r)
    }
  }
  for (let i = 0; i < segs; i++)
    for (let j = 0; j < radial; j++) {
      const a = i * radial + j
      const b = i * radial + ((j + 1) % radial)
      idx.push(a, a + radial, b, b, a + radial, b + radial)
    }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setIndex(idx)
  const flat = g.toNonIndexed()
  g.dispose()
  paintFaces(flat, () => base.clone().offsetHSL(0, (rng() - 0.5) * 0.06, (rng() - 0.5) * 0.08))
  return flat
}

/** Tô mỗi mặt tam giác một màu (geometry non-indexed). */
function paintFaces(g: THREE.BufferGeometry, pick: (cx: number, cy: number, cz: number, n: THREE.Vector3) => THREE.Color, center?: THREE.Vector3) {
  const p = g.attributes.position
  const col = new Float32Array(p.count * 3)
  const a = new THREE.Vector3()
  const b = new THREE.Vector3()
  const c = new THREE.Vector3()
  const n = new THREE.Vector3()
  for (let f = 0; f < p.count; f += 3) {
    a.fromBufferAttribute(p, f)
    b.fromBufferAttribute(p, f + 1)
    c.fromBufferAttribute(p, f + 2)
    const cx = (a.x + b.x + c.x) / 3
    const cy = (a.y + b.y + c.y) / 3
    const cz = (a.z + b.z + c.z) / 3
    n.subVectors(b, a).cross(c.sub(a)).normalize()
    // pháp tuyến hướng RA ngoài tâm khối (không phụ thuộc chiều cuốn tam giác)
    if (center && n.x * (cx - center.x) + n.y * (cy - center.y) + n.z * (cz - center.z) < 0) n.negate()
    const k = pick(cx, cy, cz, n)
    for (let v = 0; v < 3; v++) col.set([k.r, k.g, k.b], (f + v) * 3)
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3))
  g.computeVertexNormals()
}

/** Khối đa diện méo (cùng đỉnh méo như nhau -> không hở mặt), trả về non-indexed. */
function lumpy(geo: THREE.BufferGeometry, rng: () => number, amt: number, squashY = 1) {
  const g = geo.index ? geo.toNonIndexed() : geo
  const p = g.attributes.position
  const memo = new Map<string, number>()
  for (let i = 0; i < p.count; i++) {
    const k = `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`
    if (!memo.has(k)) memo.set(k, 1 - amt / 2 + rng() * amt)
    const s = memo.get(k)!
    p.setXYZ(i, p.getX(i) * s, p.getY(i) * s * squashY, p.getZ(i) * s)
  }
  return g
}

export function merge(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const out = new THREE.BufferGeometry()
  for (const name of ['position', 'color']) {
    const size = 3
    const total = list.reduce((n, g) => n + g.attributes.position.count, 0)
    const arr = new Float32Array(total * size)
    let off = 0
    for (const g of list) {
      arr.set(g.attributes[name].array as Float32Array, off)
      off += g.attributes.position.count * size
    }
    out.setAttribute(name, new THREE.BufferAttribute(arr, size))
  }
  list.forEach((g) => g.dispose())
  out.computeVertexNormals()
  return out
}

/** Đảo nổi: viền lượn theo nhiễu; mặt cỏ hơi gồ; lớp đất; đáy đá nhọn dần thành mũi, sọc tầng đá. */
function buildIsland(rng: () => number, S: number) {
  const R = 2.6
  const w = [rng() * TAU, rng() * TAU, rng() * TAU]
  const edge = (a: number) => R * (1 + 0.09 * Math.sin(a * 3 + w[0]) + 0.06 * Math.sin(a * 5 + w[1]) + 0.035 * Math.sin(a * 9 + w[2]))
  // vòng: [hệ số bán kính, y, loại]
  const rings: [number, number, 'grass' | 'soil' | 'rock'][] = [
    [0.35, 0.1, 'grass'],
    [0.7, 0.06, 'grass'],
    [0.93, 0.0, 'grass'],
    [1.0, -0.06, 'grass'],
    [0.99, -0.3, 'soil'],
    [0.9, -0.55, 'rock'],
    [0.78, -0.95, 'rock'],
    [0.62, -1.4, 'rock'],
    [0.45, -1.85, 'rock'],
    [0.28, -2.3, 'rock'],
    [0.12, -2.75, 'rock'],
  ]
  const ringPts = rings.map(([k, y], ri) =>
    Array.from({ length: S }, (_, j) => {
      const a = (j / S) * TAU
      const deep = ri >= 5
      const r = edge(a) * k * (deep ? 0.85 + rng() * 0.3 : 1)
      return new THREE.Vector3(Math.cos(a) * r, y + (deep ? (rng() - 0.5) * 0.25 : (rng() - 0.5) * 0.03), Math.sin(a) * r)
    })
  )
  const tip = new THREE.Vector3((rng() - 0.5) * 0.3, -3.25, (rng() - 0.5) * 0.3)
  const top = new THREE.Vector3(0, 0.12, 0)
  const pos: number[] = []
  const kind: ('grass' | 'soil' | 'rock')[] = []
  const tri = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, k: 'grass' | 'soil' | 'rock') => {
    pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z)
    kind.push(k)
  }
  for (let j = 0; j < S; j++) {
    const n = (j + 1) % S
    tri(top, ringPts[0][n], ringPts[0][j], 'grass')
    for (let r = 0; r < rings.length - 1; r++) {
      const A = ringPts[r]
      const B = ringPts[r + 1]
      const k = rings[r + 1][2] === 'grass' ? 'grass' : rings[r][2] === 'grass' ? 'soil' : rings[r + 1][2]
      tri(A[j], A[n], B[j], k)
      tri(A[n], B[n], B[j], k)
    }
    const L = ringPts[rings.length - 1]
    tri(L[j], L[n], tip, 'rock')
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  const grassA = new THREE.Color(0x5f9a3e)
  const grassB = new THREE.Color(0x8cc25a)
  const soil = new THREE.Color(0x7a5434)
  const rockA = new THREE.Color(0x8a7a6a)
  const rockB = new THREE.Color(0x6a5c50)
  let f = 0
  paintFaces(g, (_x, y, _z, n) => {
    const k = kind[f++]
    const lit = Math.max(0, n.dot(SUN))
    if (k === 'grass') return grassA.clone().lerp(grassB, 0.25 + lit * 0.55 + rng() * 0.2)
    if (k === 'soil') return soil.clone().offsetHSL(0, 0, (rng() - 0.5) * 0.06)
    // sọc tầng đá theo độ sâu + đốm
    const band = Math.sin(y * 4.2) > 0.35 ? 0.1 : 0
    return rockB.clone().lerp(rockA, 0.3 + lit * 0.5 + band + rng() * 0.12)
  }, new THREE.Vector3(0, -0.6, 0))
  return { geo: g, edge, R }
}

export function buildGrove(seed: string, mobile: boolean): GroveShape {
  const rng = mulberry32(hashString(seed || 'grove'))
  const island = buildIsland(rng, mobile ? 22 : 30)

  // ---------- CÂY ----------
  const bark = new THREE.Color(0x6e4a30)
  const woods: THREE.BufferGeometry[] = []
  const blobs: Blob[] = []
  const lean = (rng() - 0.5) * 0.5
  const fork = new THREE.Vector3(lean, 1.9 + rng() * 0.4, (rng() - 0.5) * 0.3)
  woods.push(
    taperTube(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3((rng() - 0.5) * 0.25, 0.7, (rng() - 0.5) * 0.2),
        new THREE.Vector3(lean * 0.6, 1.4, 0),
        fork,
      ]),
      0.34,
      0.2,
      7,
      8,
      rng,
      bark
    )
  )
  // bạnh rễ bò trên mặt đảo
  const nr = 5
  for (let i = 0; i < nr; i++) {
    const a = (i / nr) * TAU + rng() * 0.5
    const L = 0.7 + rng() * 0.5
    woods.push(
      taperTube(
        new THREE.CatmullRomCurve3([
          new THREE.Vector3(0, 0.35, 0),
          new THREE.Vector3(Math.cos(a) * 0.35, 0.12, Math.sin(a) * 0.35),
          new THREE.Vector3(Math.cos(a) * L, 0.02, Math.sin(a) * L),
        ]),
        0.16,
        0.03,
        5,
        4,
        rng,
        bark
      )
    )
  }
  // cành 2 tầng; ngọn mỗi cành ôm 1 khối tán
  const n1 = 3 + Math.floor(rng() * 2)
  const a0 = rng() * TAU
  for (let i = 0; i < n1; i++) {
    const a = a0 + (i / n1) * TAU + (rng() - 0.5) * 0.5
    const out = 0.9 + rng() * 0.5
    const end = new THREE.Vector3(fork.x + Math.cos(a) * out, fork.y + 0.9 + rng() * 0.6, fork.z + Math.sin(a) * out)
    const mid = fork.clone().lerp(end, 0.5).add(new THREE.Vector3(0, -0.12, 0))
    woods.push(taperTube(new THREE.CatmullRomCurve3([fork, mid, end]), 0.17, 0.09, 6, 5, rng, bark))
    blobs.push({ c: end.clone().add(new THREE.Vector3(0, 0.3, 0)), r: 0.75 + rng() * 0.25 })
    for (let k = 0; k < 2; k++) {
      const b = a + (k ? 0.7 : -0.7) + (rng() - 0.5) * 0.4
      const tw = end.clone().add(new THREE.Vector3(Math.cos(b) * (0.5 + rng() * 0.4), 0.35 + rng() * 0.5, Math.sin(b) * (0.5 + rng() * 0.4)))
      woods.push(taperTube(new THREE.CatmullRomCurve3([end, end.clone().lerp(tw, 0.5).add(new THREE.Vector3(0, 0.05, 0)), tw]), 0.08, 0.035, 5, 4, rng, bark))
      blobs.push({ c: tw.clone().add(new THREE.Vector3(0, 0.2, 0)), r: 0.5 + rng() * 0.22 })
    }
  }
  blobs.push({ c: new THREE.Vector3(fork.x, fork.y + 2.0 + rng() * 0.3, fork.z), r: 0.95 + rng() * 0.25 })

  // dây leo / rễ thòng dưới đáy đảo (dùng chung vật liệu gỗ, tông xanh rêu)
  const vine = new THREE.Color(0x4a6a3a)
  const nv = mobile ? 4 : 7
  for (let i = 0; i < nv; i++) {
    const a = rng() * TAU
    const r0 = island.edge(a) * 0.92
    const len = 0.6 + rng() * 1.1
    const p0 = new THREE.Vector3(Math.cos(a) * r0, -0.25, Math.sin(a) * r0)
    woods.push(
      taperTube(
        new THREE.CatmullRomCurve3([p0, p0.clone().add(new THREE.Vector3((rng() - 0.5) * 0.2, -len * 0.5, (rng() - 0.5) * 0.2)), p0.clone().add(new THREE.Vector3((rng() - 0.5) * 0.3, -len, (rng() - 0.5) * 0.3))]),
        0.035,
        0.012,
        4,
        5,
        rng,
        rng() < 0.5 ? vine : bark
      )
    )
  }

  // tán: icosahedron méo, mỗi mặt sáng/tối theo hướng nắng + độ cao + đốm
  const [dark, light] = LEAF_TONES[Math.floor(rng() * LEAF_TONES.length)]
  const cDark = new THREE.Color(dark)
  const cLight = new THREE.Color(light)
  let minY = Infinity
  let maxY = -Infinity
  for (const b of blobs) {
    minY = Math.min(minY, b.c.y - b.r)
    maxY = Math.max(maxY, b.c.y + b.r)
  }
  const crowns = blobs.map((b) => {
    const g = lumpy(new THREE.IcosahedronGeometry(b.r, 1), rng, 0.26, 0.88)
    g.translate(b.c.x, b.c.y, b.c.z)
    paintFaces(g, (_x, y, _z, n) => {
      const h = (y - minY) / Math.max(0.01, maxY - minY)
      const lit = Math.max(0, n.dot(SUN))
      return cDark.clone().lerp(cLight, THREE.MathUtils.clamp(h * 0.35 + lit * 0.55 + (rng() - 0.5) * 0.18, 0, 1))
    }, b.c)
    return g
  })

  // ---------- ĐÁ ----------
  const stoneA = new THREE.Color(0x9a8e80)
  const stoneB = new THREE.Color(0x6e655c)
  const stone = (r: number, at: THREE.Vector3) => {
    const g = lumpy(new THREE.DodecahedronGeometry(r, 0), rng, 0.4, 0.7)
    g.rotateY(rng() * TAU)
    g.translate(at.x, at.y, at.z)
    paintFaces(g, (_x, _y, _z, n) => stoneB.clone().lerp(stoneA, 0.3 + Math.max(0, n.dot(SUN)) * 0.6), at)
    return g
  }
  const rocks: THREE.BufferGeometry[] = []
  for (let i = 0; i < 5; i++) {
    const a = rng() * TAU
    const r = island.edge(a) * (0.55 + rng() * 0.35)
    rocks.push(stone(0.12 + rng() * 0.16, new THREE.Vector3(Math.cos(a) * r, 0.02, Math.sin(a) * r)))
  }
  const floaters = Array.from({ length: mobile ? 2 : 3 }, (_, i) => {
    const a = rng() * TAU
    const pos = new THREE.Vector3(Math.cos(a) * (3.2 + rng() * 0.6), -0.9 - i * 0.6 - rng() * 0.4, Math.sin(a) * (3.2 + rng() * 0.6))
    const g = lumpy(new THREE.DodecahedronGeometry(0.2 + rng() * 0.18, 0), rng, 0.4, 0.8)
    // mảnh đá bay có mặt cỏ nhỏ trên đỉnh
    paintFaces(g, (_x, y, _z, n) => (y > 0.05 && n.y > 0.4 ? new THREE.Color(0x7fb04e) : stoneB.clone().lerp(stoneA, 0.3 + Math.max(0, n.dot(SUN)) * 0.6)), new THREE.Vector3())
    return { geo: g, pos, phase: rng() * TAU }
  })

  // ---------- CỎ + HOA (instanced) ----------
  const dummy = new THREE.Object3D()
  const tufts: GroveShape['tufts'] = []
  const nt = mobile ? 70 : 130
  for (let i = 0; i < nt; i++) {
    const a = rng() * TAU
    const r = Math.sqrt(0.06 + rng() * 0.94) * island.edge(a) * 0.95
    if (r < 0.5) continue
    dummy.position.set(Math.cos(a) * r, 0.1 * (1 - r / island.R) - 0.01, Math.sin(a) * r)
    dummy.rotation.set((rng() - 0.5) * 0.4, rng() * TAU, (rng() - 0.5) * 0.4)
    const s = 0.7 + rng() * 0.7
    dummy.scale.set(s, s * (0.8 + rng() * 0.6), s)
    dummy.updateMatrix()
    tufts.push({ m: dummy.matrix.clone(), color: new THREE.Color(0x5f9a3e).lerp(new THREE.Color(0xb4dc6a), rng()) })
  }
  const PETALS = [0xffffff, 0xffe27a, 0xf7a8c4, 0xc9b4ff]
  const flowers: GroveShape['flowers'] = []
  const nf = mobile ? 14 : 26
  for (let i = 0; i < nf; i++) {
    const a = rng() * TAU
    const r = (0.35 + rng() * 0.6) * island.edge(a)
    dummy.position.set(Math.cos(a) * r, 0.12 * (1 - r / island.R) + 0.07, Math.sin(a) * r)
    dummy.rotation.set(0, rng() * TAU, 0)
    dummy.scale.setScalar(0.8 + rng() * 0.6)
    dummy.updateMatrix()
    flowers.push({ m: dummy.matrix.clone(), color: new THREE.Color(PETALS[Math.floor(rng() * PETALS.length)]) })
  }

  return {
    wood: merge(woods),
    crown: merge(crowns),
    island: island.geo,
    rocks: merge(rocks),
    floaters,
    tufts,
    flowers,
    blobs,
  }
}

/** Chỗ treo tờ ước (tất định theo id): điểm ở NỬA DƯỚI một khối tán -> dây rủ xuống. */
export function hangFor(id: string, blobs: Blob[]) {
  const r = mulberry32(hashString(id))
  const b = blobs[Math.floor(r() * blobs.length)]
  const a = r() * TAU
  const k = 0.55 + r() * 0.35
  const tip = new THREE.Vector3(b.c.x + Math.cos(a) * b.r * k, b.c.y - b.r * (0.45 + r() * 0.2), b.c.z + Math.sin(a) * b.r * k)
  const anchor = tip.clone().add(new THREE.Vector3(0, -(0.25 + r() * 0.35), 0))
  return { tip, anchor }
}
