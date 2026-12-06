// Tờ giấy ước treo trên cây (WishPapers + DecorPapers) — dùng chung 1 kiểu vật liệu:
// - LẮC THEO GIÓ CHẠY GPU: ma trận instance chỉ đặt 1 lần (vị trí + hướng), vertex shader xoay
//   quanh điểm treo (gốc toạ độ của geometry) theo uTime/uWind + attribute aSwing (pha, nhịp, biên độ).
//   Trước đây mỗi khung hình JS ghi lại tới ~630 ma trận + upload instanceMatrix -> giờ 0 việc CPU.
// - Giấy có hoạ tiết (texture canvas vẽ 1 lần): vân giấy dó, viền nhũ vàng, vài nét mực thư pháp.
//   Màu nền = instance color (màu chủ đề); hoạ tiết phủ lên bằng alpha -> nhũ vàng không bị nhuộm.
// - Tờ hơi cong (2 đoạn ngang) để bắt sáng như giấy thật, không phẳng lì như miếng nhựa.
import * as THREE from 'three'

/** Uniform DÙNG CHUNG cho mọi tờ giấy — PaperClock cập nhật 1 lần mỗi khung hình. */
export const paperUniforms = {
  uTime: { value: 0 },
  uWind: { value: 1 },
}

let tex: THREE.CanvasTexture | null = null

/** Texture hoạ tiết giấy (RGB = màu hoạ tiết, A = độ phủ lên màu nền). Vẽ 1 lần, dùng chung. */
export function paperTexture(): THREE.CanvasTexture {
  if (tex) return tex
  const W = 64
  const H = 96
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const g = c.getContext('2d')!
  // vân giấy dó: đốm sáng/tối rất nhẹ (độ phủ thấp)
  let s = 0x9e3779b1
  const rnd = () => {
    s ^= s << 13
    s ^= s >>> 17
    s ^= s << 5
    return ((s >>> 0) % 10000) / 10000
  }
  for (let i = 0; i < 260; i++) {
    const light = rnd() < 0.5
    g.fillStyle = light ? `rgba(255,236,220,${0.05 + rnd() * 0.08})` : `rgba(60,0,10,${0.05 + rnd() * 0.08})`
    g.fillRect(rnd() * W, rnd() * H, 1 + rnd() * 3, 1)
  }
  // viền nhũ vàng mảnh bên trong mép
  g.strokeStyle = 'rgba(240,196,98,0.95)'
  g.lineWidth = 2
  g.strokeRect(5, 9, W - 10, H - 15)
  // lỗ xỏ dây
  g.fillStyle = 'rgba(70,30,10,0.9)'
  g.beginPath()
  g.arc(W / 2, 5, 1.8, 0, Math.PI * 2)
  g.fill()
  // 2 cột "chữ" thư pháp: các nét mực ngắn, đậm nhạt
  g.lineCap = 'round'
  for (const x of [W * 0.62, W * 0.38]) {
    let y = 18
    while (y < H - 16) {
      const len = 4 + rnd() * 7
      g.strokeStyle = `rgba(28,10,8,${0.55 + rnd() * 0.35})`
      g.lineWidth = 1.6 + rnd() * 1.6
      g.beginPath()
      const dx = (rnd() - 0.5) * 6
      g.moveTo(x - dx / 2, y)
      g.quadraticCurveTo(x + (rnd() - 0.5) * 5, y + len / 2, x + dx / 2, y + len)
      g.stroke()
      y += len + 2 + rnd() * 3
    }
  }
  tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 2
  return tex
}

/** Geometry tờ giấy: điểm treo ở gốc, giấy rủ xuống dưới dây; cong nhẹ theo bề ngang. */
export function paperGeometry(w: number, h: number, stringLen: number): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(w, h, 4, 1)
  const p = g.attributes.position as THREE.BufferAttribute
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) / (w / 2) // -1..1
    p.setZ(i, -0.18 * w * u * u)
  }
  g.translate(0, -(stringLen + h / 2), 0)
  g.computeVertexNormals()
  return g
}

/** attribute instanced aSwing = (pha, nhịp, biên độ) cho từng tờ. */
export function swingAttribute(items: { phase: number; speed: number; amp: number }[]) {
  const a = new Float32Array(items.length * 3)
  items.forEach((d, i) => {
    a[i * 3] = d.phase
    a[i * 3 + 1] = d.speed
    a[i * 3 + 2] = d.amp
  })
  return new THREE.InstancedBufferAttribute(a, 3)
}

const SWING = /* glsl */ `
  attribute vec3 aSwing;
  uniform float uTime;
  uniform float uWind;
  mat3 paperSwing() {
    float sw = aSwing.z * uWind * sin(uTime * aSwing.y + aSwing.x);
    float ax = sw * 0.6;
    float cx = cos(ax), sx = sin(ax), cz = cos(sw), sz = sin(sw);
    // Rx * Rz (cột) — giống Euler(sw*0.6, 0, sw) cũ
    mat3 rx = mat3(1.0, 0.0, 0.0,  0.0, cx, sx,  0.0, -sx, cx);
    mat3 rz = mat3(cz, sz, 0.0,  -sz, cz, 0.0,  0.0, 0.0, 1.0);
    return rx * rz;
  }
`

/**
 * Áp lắc GPU (+ hoạ tiết nếu `decorated`) vào một material instanced.
 * Dây (string) dùng cùng shader lắc nhưng không hoạ tiết.
 */
export function withPaperSwing<T extends THREE.Material>(mat: T, decorated: boolean, key: string): T {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = paperUniforms.uTime
    sh.uniforms.uWind = paperUniforms.uWind
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\n${SWING}`)
      .replace(
        '#include <beginnormal_vertex>',
        `#include <beginnormal_vertex>
        objectNormal = paperSwing() * objectNormal;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        transformed = paperSwing() * transformed;`
      )
    if (decorated) {
      // map_fragment mặc định NHÂN màu -> thay bằng phủ hoạ tiết SAU khi đã nhuộm màu instance
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <map_fragment>', '')
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          vec4 deco = texture2D( map, vMapUv );
          diffuseColor.rgb = mix( diffuseColor.rgb, deco.rgb, deco.a );`
        )
    }
  }
  mat.customProgramCacheKey = () => `paper-${key}`
  return mat
}
