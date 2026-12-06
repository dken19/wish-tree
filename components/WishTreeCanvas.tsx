'use client'
import { Suspense } from 'react'
import { Canvas } from '@react-three/fiber'
import { AdaptiveDpr, ContactShadows } from '@react-three/drei'
import * as THREE from 'three'
import Tree from './three/Tree'
import Ground from './three/Ground'
import Scenery from './three/Scenery'
import Clouds from './three/Clouds'
import Meadow from './three/Meadow'
import Foliage from './three/Foliage'
import Dew from './three/Dew'
import Critters from './three/Critters'
import CalligraphyDesk from './three/CalligraphyDesk'
import TreeLantern from './three/TreeLantern'
import DecorPapers from './three/DecorPapers'
import WishPapers from './three/WishPapers'
import Rain from './three/Rain'
import StonePath from './three/StonePath'
import CameraRig from './three/CameraRig'
import SceneEnv from './three/SceneEnv'
import SceneWarmup from './three/SceneWarmup'

export default function WishTreeCanvas() {
  const isMobile =
    typeof window !== 'undefined' &&
    (matchMedia('(pointer:coarse)').matches || window.innerWidth < 760)

  return (
    <Canvas
      style={{ position: 'fixed', inset: 0, zIndex: 1, touchAction: 'none' }}
      dpr={[1, isMobile ? 1.5 : 2]}
      shadows
      gl={{
        antialias: !isMobile,
        alpha: true,
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: 1.0,
      }}
      camera={{ fov: 46, near: 0.1, far: 450, position: [0, 4.4, 14] }}
      onCreated={({ gl }) => {
        gl.outputColorSpace = THREE.SRGBColorSpace
        gl.shadowMap.type = THREE.PCFShadowMap // PCFSoft đã bị three 0.18x bỏ (tự rơi về PCF + cảnh báo)
        // báo sẵn sàng do <SceneWarmup> làm (chờ asset + compile shader + 2 khung hình)
      }}
    >
      <AdaptiveDpr pixelated={false} />
      <Suspense fallback={null}>
        <SceneWarmup />
      </Suspense>
      <SceneEnv />
      <CameraRig />

      <group>
        <Scenery />
        <Clouds />
        <Ground />
        <StonePath />
        <Meadow />
        <Tree />
        <Foliage />
        {/* bóng tán cây mềm in xuống đất — CHỈ vẽ vài khung đầu rồi giữ nguyên (cây gần như đứng yên):
            trước đây mỗi khung vẽ lại cả cảnh vào RT 1024 + 2 lượt blur, rất tốn trên điện thoại */}
        <ContactShadows
          frames={6}
          position={[0, 0.02, 0]}
          scale={18}
          far={7}
          blur={2.6}
          opacity={0.5}
          resolution={isMobile ? 512 : 1024}
          color="#2a2012"
        />
        <DecorPapers />
        <WishPapers />
        <CalligraphyDesk />
        <TreeLantern />
        <Rain />
        <Dew />
        <Critters />
      </group>
    </Canvas>
  )
}
