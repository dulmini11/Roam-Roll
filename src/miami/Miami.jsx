import { Suspense, useMemo } from 'react'
import * as THREE from 'three'
import StaticShadows from '../shared/StaticShadows'
import { GlbClouds } from '../shared/Clouds3D'
import Pending from '../shared/Pending'
import Buildings from './Buildings'
import Details from './Details'
import Streets from './Streets'
import { track, ROAD_WIDTH } from './layout'

const SKY = '#a8d4ee'

function banner() {
  const c = document.createElement('canvas')
  c.width = 1024
  c.height = 96
  const g = c.getContext('2d')
  g.fillStyle = '#15131c'
  g.fillRect(0, 0, 1024, 96)
  for (let x = 0; x < 6; x++)
    for (let y = 0; y < 4; y++) {
      g.fillStyle = (x + y) % 2 ? '#15131c' : '#ffffff'
      g.fillRect(x * 24, y * 24, 24, 24)
      g.fillRect(1024 - 144 + x * 24, y * 24, 24, 24)
    }
  g.fillStyle = '#ffffff'
  g.font = '900 58px Unbounded, Arial, sans-serif'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillText('ROAM & ROLL', 512, 50)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

function checker() {
  const c = document.createElement('canvas')
  c.width = 26
  c.height = 3
  const g = c.getContext('2d')
  for (let x = 0; x < 26; x++)
    for (let y = 0; y < 3; y++) {
      g.fillStyle = (x + y) % 2 ? '#222' : '#fff'
      g.fillRect(x, y, 1, 1)
    }
  const t = new THREE.CanvasTexture(c)
  t.magFilter = THREE.NearestFilter
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

// chequered line and a gantry over the first metres of the lap
function StartLine() {
  const [sign, line] = useMemo(() => [banner(), checker()], [])
  const { p, angle } = useMemo(() => {
    const p = track.getPointAt(0)
    const t = track.getTangentAt(0)
    return { p, angle: Math.atan2(-t.x, -t.z) } // cars drive towards -Z of this group
  }, [])
  const w = ROAD_WIDTH + 3
  return (
    <group position={[p.x, p.y, p.z]} rotation-y={angle}>
      <mesh rotation-x={-Math.PI / 2} position-y={0.06} receiveShadow>
        <planeGeometry args={[ROAD_WIDTH - 1, 3]} />
        <meshStandardMaterial map={line} polygonOffset polygonOffsetFactor={-4} polygonOffsetUnits={-4} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[(s * w) / 2, 5, 0]} castShadow>
          <boxGeometry args={[0.8, 10, 0.8]} />
          <meshStandardMaterial color="#2a2733" metalness={0.4} roughness={0.5} />
        </mesh>
      ))}
      <mesh position={[0, 9.4, 0]} castShadow>
        <boxGeometry args={[w + 0.8, 2.8, 0.9]} />
        <meshStandardMaterial color="#15131c" roughness={0.6} />
      </mesh>
      {[0, Math.PI].map((r) => (
        <mesh key={r} position={[0, 9.4, r ? -0.47 : 0.47]} rotation-y={r}>
          <planeGeometry args={[w + 0.6, 2.7]} />
          <meshStandardMaterial map={sign} roughness={0.6} />
        </mesh>
      ))}
    </group>
  )
}

/** Location 06: a sunny seaside city made for this game, with a 6 km lap over two bridges */
export default function Miami() {
  return (
    <>
      <color attach="background" args={[SKY]} />
      <fog attach="fog" args={[SKY, 500, 2600]} />
      <hemisphereLight args={['#eaf4ff', '#b8a88c', 1.35]} />
      <directionalLight
        position={[700, 1100, 900]}
        intensity={2.6}
        color="#fff0d8"
        castShadow
        shadow-mapSize={[4096, 4096]}
        shadow-bias={-0.0006}
        shadow-normalBias={0.6}
        shadow-camera-left={-1300}
        shadow-camera-right={1300}
        shadow-camera-top={1400}
        shadow-camera-bottom={-1400}
        shadow-camera-near={100}
        shadow-camera-far={3600}
      />
      <StaticShadows />
      <Streets />
      <Buildings />
      <Suspense fallback={<Pending />}>
        <Details />
      </Suspense>
      <StartLine />
      <Suspense fallback={<Pending />}>
        <GlbClouds count={18} radius={1300} height={420} />
      </Suspense>
    </>
  )
}
