import { Suspense, useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { EffectComposer, Bloom, Vignette } from '@react-three/postprocessing'
import StaticShadows from '../shared/StaticShadows'
import NightTrack from './NightTrack'
import Buildings from './Buildings'
import RealBuildings from './RealBuildings'
import Billboards from './Billboards'
import Murals from './Murals'
import SideBanners from './SideBanners'
import LedPillars from './LedPillars'
import NeonModels from './NeonModels'
import { CITY, BLOCK, STREET } from './layout'
import Pending from '../shared/Pending'

const SKY = '#060a17'

// dark city streets on a grid, with faint lane dashes
function Streets() {
  const ref = useRef()
  const dash = useRef()
  const { strips, dashes } = useMemo(() => {
    const strips = []
    const dashes = []
    for (let x = CITY.x0; x <= CITY.x1; x += BLOCK) {
      strips.push({ x, z: 0, w: STREET, d: CITY.z1 - CITY.z0 + STREET })
      for (let z = CITY.z0; z < CITY.z1; z += 7) dashes.push({ x, z, rot: 0 })
    }
    for (let z = CITY.z0; z <= CITY.z1; z += BLOCK) {
      strips.push({ x: 0, z, w: CITY.x1 - CITY.x0 + STREET, d: STREET })
      for (let x = CITY.x0; x < CITY.x1; x += 7) dashes.push({ x, z, rot: Math.PI / 2 })
    }
    return { strips, dashes }
  }, [])
  const geo = useMemo(() => new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), [])
  useLayoutEffect(() => {
    const d = new THREE.Object3D()
    strips.forEach((s, i) => {
      d.position.set(s.x, 0.02, s.z)
      d.rotation.set(0, 0, 0)
      d.scale.set(s.w, 1, s.d)
      d.updateMatrix()
      ref.current.setMatrixAt(i, d.matrix)
    })
    dashes.forEach((t, i) => {
      d.position.set(t.x, 0.03, t.z)
      d.rotation.set(0, t.rot, 0)
      d.scale.set(0.2, 1, 2.8)
      d.updateMatrix()
      dash.current.setMatrixAt(i, d.matrix)
    })
    for (const r of [ref, dash]) {
      r.current.instanceMatrix.needsUpdate = true
      r.current.computeBoundingSphere()
    }
  }, [strips, dashes])
  return (
    <>
      <instancedMesh ref={ref} args={[geo, undefined, strips.length]} receiveShadow>
        <meshStandardMaterial color="#1c1d24" roughness={0.6} metalness={0.2} />
      </instancedMesh>
      <instancedMesh ref={dash} args={[geo, undefined, dashes.length]}>
        <meshStandardMaterial color="#8c8c8c" />
      </instancedMesh>
    </>
  )
}

// Location 05: night street circuit through a city — your building models, glowing at night
export default function NightCity() {
  return (
    <>
      <color attach="background" args={[SKY]} />
      <fog attach="fog" args={['#0b1224', 160, 760]} />
      <hemisphereLight args={['#3a4a7a', '#0b0d14', 0.45]} />
      {/* moonlight */}
      <directionalLight
        position={[-200, 300, 120]}
        intensity={0.7}
        color="#a9b8ff"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0005}
        shadow-camera-left={-420}
        shadow-camera-right={420}
        shadow-camera-top={360}
        shadow-camera-bottom={-360}
        shadow-camera-far={1000}
      />
      <StaticShadows />

      {/* pavement under the whole city */}
      <mesh rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[CITY.x1 - CITY.x0 + 300, CITY.z1 - CITY.z0 + 300]} />
        <meshStandardMaterial color="#15161c" roughness={0.9} />
      </mesh>
      <Streets />
      <NightTrack />
      <Suspense fallback={<Pending />}>
        <Billboards />
      </Suspense>
      <Suspense fallback={<Pending />}>
        <NeonModels />
      </Suspense>
      <Suspense fallback={<Pending />}>
        <Murals />
        <SideBanners />
        <LedPillars />
      </Suspense>
      <Suspense fallback={<Pending />}>
        <RealBuildings />
        <Buildings />
      </Suspense>

      {/* glow: bright lamps, windows and neon bleed light like a night photo */}
      <EffectComposer multisampling={0}>
        <Bloom mipmapBlur intensity={0.85} luminanceThreshold={0.75} luminanceSmoothing={0.2} />
        <Vignette eskil={false} offset={0.2} darkness={0.7} />
      </EffectComposer>
    </>
  )
}
