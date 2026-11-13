import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'

// vertical stripes (or checks) painted on a canvas
function balloonTexture(colors, checks) {
  const c = document.createElement('canvas')
  c.width = 128
  c.height = 64
  const ctx = c.getContext('2d')
  const n = colors.length * 2
  for (let i = 0; i < n; i++)
    for (let j = 0; j < (checks ? 4 : 1); j++) {
      ctx.fillStyle = colors[(i + j) % colors.length]
      ctx.fillRect((i * 128) / n, (j * 64) / (checks ? 4 : 1), 128 / n + 1, 64 / (checks ? 4 : 1) + 1)
    }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

const BALLOONS = [
  { pos: [-180, 70, 190], colors: ['#ffffff', '#cfe8ff'], scale: 1.1 },
  { pos: [260, 95, -60], colors: ['#e2453f', '#ff7fa8'], scale: 0.9 },
  { pos: [150, 80, -230], colors: ['#f2c14e', '#e2453f', '#4fae84', '#3d7bd9'], scale: 1 },
  { pos: [320, 110, 70], colors: ['#2b2b33', '#f2c14e'], checks: true, scale: 1 },
  { pos: [-60, 120, -260], colors: ['#ff4f8b', '#ffd1e0'], scale: 0.8 },
  { pos: [-330, 90, -60], colors: ['#3d7bd9', '#ffffff'], scale: 0.9 },
]

function Balloon({ pos, colors, checks, scale, phase }) {
  const ref = useRef()
  const tex = useMemo(() => balloonTexture(colors, checks), [colors, checks])
  useFrame(({ clock }) => {
    const t = clock.elapsedTime * 0.25 + phase
    ref.current.position.set(pos[0] + Math.sin(t) * 6, pos[1] + Math.sin(t * 1.7) * 3, pos[2] + Math.cos(t * 0.8) * 6)
    ref.current.rotation.y = t * 0.3
  })
  return (
    <group ref={ref} scale={scale * 4}>
      <mesh scale={[1, 1.15, 1]}>
        <sphereGeometry args={[1, 24, 16]} />
        <meshStandardMaterial map={tex} roughness={0.6} />
      </mesh>
      <mesh position-y={-1.25}>
        <coneGeometry args={[0.55, 0.7, 16, 1, true]} />
        <meshStandardMaterial map={tex} side={THREE.DoubleSide} />
      </mesh>
      <mesh position-y={-1.95}>
        <boxGeometry args={[0.35, 0.3, 0.35]} />
        <meshStandardMaterial color="#8a5a3c" />
      </mesh>
    </group>
  )
}

export default function Balloons() {
  return BALLOONS.map((b, i) => <Balloon key={i} {...b} phase={i * 1.7} />)
}
