import { useMemo } from 'react'
import * as THREE from 'three'
import { useTexture } from '@react-three/drei'
import { groundMaterial } from '../shared/groundTexture'
import { sampleCurve, strip, wallVar, Tyres, Floodlights } from '../island/Circuit'
import { track, ROAD_WIDTH } from './layout'

const N = 700

/** Width of grass and sand beside the road at each sample */
export function roadside(s) {
  const verge = () => ROAD_WIDTH / 2 + 3
  const runoff = (i, side) => {
    const c = s.curv[i % s.n]
    if ((c > 0 ? -1 : 1) !== side) return 0
    return Math.min(14, Math.max(0, (Math.abs(c) - 0.012) * 380))
  }
  return { verge, runoff }
}

/** The roval: asphalt, lines, kerbs, verges, sand run-offs, barriers, tyre walls and floodlights */
export default function TownTrack() {
  const tarmac = useTexture('/models/town/asphalt.jpg')
  const asphalt = useMemo(() => groundMaterial(tarmac, { size: 9, color: '#e2dfe6' }), [tarmac])
  const parts = useMemo(() => {
    const s = sampleCurve(track, N, true, { bridges: false })
    const half = ROAD_WIDTH / 2
    const { verge, runoff } = roadside(s)
    const kerb = (i) => (Math.abs(s.curv[i % N]) > 0.016 ? 1.6 : 0)
    const red = new THREE.Color('#e2453f')
    const white = new THREE.Color('#ffffff')
    const stripe = (i) => (Math.floor(i / 2) % 2 ? red : white)
    const bOff = (i, side) => side * (verge(i) + runoff(i, side) + 0.6)
    const always = () => true

    // tyre walls on the outside of corners
    const tyres = []
    for (let i = 0; i < N; i++)
      for (const side of [-1, 1]) {
        if (runoff(i, side) < 2) continue
        const off = side * (verge(i) + runoff(i, side) + 0.25)
        const p = s.pts[i]
        const sd = s.sides[i]
        for (const along of [-0.42, 0.42]) {
          const x = p.x + sd.x * off + sd.y * along
          const z = p.z + sd.y * off - sd.x * along
          for (let h = 0; h < 3; h++) tyres.push({ x, z, y: 0.12 + h * 0.24, top: h === 2, stripe: Math.floor(i / 2) % 2 })
        }
      }

    // floodlights every ~35 m, alternating sides
    const lights = []
    for (let i = 0, k = 0; i < N; i += 22, k++) {
      const side = k % 2 ? 1 : -1
      const off = side * (verge(i) + runoff(i, side) + 3.5)
      const p = s.pts[i]
      lights.push({ x: p.x + s.sides[i].x * off, z: p.z + s.sides[i].y * off, rot: Math.atan2(-s.sides[i].x * side, -s.sides[i].y * side) })
    }

    // checkered start line on the front straight
    let startI = 0
    let best = Infinity
    s.pts.forEach((p, i) => {
      const d = (p.x - 0) ** 2 + (p.z - 74) ** 2
      if (d < best) (best = d), (startI = i)
    })

    return {
      verge: strip(s, { from: (i) => -verge(i), to: verge, lift: 0.04 }),
      runL: strip(s, { from: verge, to: (i) => verge(i) + runoff(i, 1), lift: 0.05 }),
      runR: strip(s, { from: (i) => -verge(i) - runoff(i, -1), to: (i) => -verge(i), lift: 0.05 }),
      asphalt: strip(s, { from: () => -half, to: () => half, lift: 0.08 }),
      lineL: strip(s, { from: () => half - 0.8, to: () => half - 0.4, lift: 0.1 }),
      lineR: strip(s, { from: () => -half + 0.4, to: () => -half + 0.8, lift: 0.1 }),
      kerbL: strip(s, { from: () => half, to: (i) => half + kerb(i), lift: 0.09, colorAt: stripe }),
      kerbR: strip(s, { from: (i) => -half - kerb(i), to: () => -half, lift: 0.09, colorAt: stripe }),
      barrierL: wallVar(s, (i) => bOff(i, 1), () => -0.2, () => 1.0, always),
      barrierR: wallVar(s, (i) => bOff(i, -1), () => -0.2, () => 1.0, always),
      stripeL: wallVar(s, (i) => bOff(i, 1) - 0.02, () => 0.75, () => 1.01, always),
      stripeR: wallVar(s, (i) => bOff(i, -1) + 0.02, () => 0.75, () => 1.01, always),
      tyres,
      lights,
      start: { p: s.pts[startI], angle: Math.atan2(s.sides[startI].y, -s.sides[startI].x) },
    }
  }, [])

  const checker = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 224
    c.height = 32
    const ctx = c.getContext('2d')
    for (let x = 0; x < 14; x++)
      for (let y = 0; y < 2; y++) {
        ctx.fillStyle = (x + y) % 2 ? '#222' : '#fff'
        ctx.fillRect(x * 16, y * 16, 16, 16)
      }
    const t = new THREE.CanvasTexture(c)
    t.magFilter = THREE.NearestFilter
    t.colorSpace = THREE.SRGBColorSpace
    return t
  }, [])

  return (
    <group>
      <mesh geometry={parts.verge} receiveShadow>
        <meshStandardMaterial color="#4fae84" roughness={1} />
      </mesh>
      {['runL', 'runR'].map((k) => (
        <mesh key={k} geometry={parts[k]} receiveShadow>
          <meshStandardMaterial color="#ecd9a8" roughness={1} />
        </mesh>
      ))}
      <mesh geometry={parts.asphalt} material={asphalt} receiveShadow />
      {['lineL', 'lineR'].map((k) => (
        <mesh key={k} geometry={parts[k]}>
          <meshStandardMaterial color="#f4f4f4" />
        </mesh>
      ))}
      {['kerbL', 'kerbR'].map((k) => (
        <mesh key={k} geometry={parts[k]}>
          <meshStandardMaterial vertexColors roughness={0.8} />
        </mesh>
      ))}
      {['barrierL', 'barrierR'].map((k) => (
        <mesh key={k} geometry={parts[k]} castShadow receiveShadow>
          <meshStandardMaterial color="#c3c6cc" metalness={0.3} roughness={0.5} side={THREE.DoubleSide} />
        </mesh>
      ))}
      {['stripeL', 'stripeR'].map((k) => (
        <mesh key={k} geometry={parts[k]}>
          <meshStandardMaterial color="#3d7bd9" side={THREE.DoubleSide} />
        </mesh>
      ))}
      <Tyres items={parts.tyres} />
      <Floodlights items={parts.lights} />
      <mesh position={[parts.start.p.x, 0.12, parts.start.p.z]} rotation={[-Math.PI / 2, 0, parts.start.angle]}>
        <planeGeometry args={[ROAD_WIDTH, 2]} />
        <meshStandardMaterial map={checker} />
      </mesh>
    </group>
  )
}
