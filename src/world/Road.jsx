import { useMemo } from 'react'
import * as THREE from 'three'
import Instanced from './Instanced'
import { roadCurve, ROAD_WIDTH } from './track'

const SEGMENTS = 600

/**
 * Builds a flat strip that follows the curve between two side offsets.
 * `colorAt(i)` (optional) gives each segment its own colour, used for curb stripes.
 */
function ribbon(inner, outer, y, colorAt) {
  const pos = []
  const col = []
  const p = new THREE.Vector3()
  const t = new THREE.Vector3()
  const side = new THREE.Vector3()
  const edges = []

  for (let i = 0; i <= SEGMENTS; i++) {
    const u = i / SEGMENTS
    roadCurve.getPointAt(u % 1, p)
    roadCurve.getTangentAt(u % 1, t)
    side.set(-t.z, 0, t.x).normalize()
    edges.push([
      new THREE.Vector3().copy(p).addScaledVector(side, inner).setY(y),
      new THREE.Vector3().copy(p).addScaledVector(side, outer).setY(y),
    ])
  }

  for (let i = 0; i < SEGMENTS; i++) {
    const [a, b] = edges[i]
    const [c, d] = edges[i + 1]
    pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z)
    pos.push(b.x, b.y, b.z, d.x, d.y, d.z, c.x, c.y, c.z)
    if (colorAt) {
      const k = colorAt(i)
      for (let v = 0; v < 6; v++) col.push(k.r, k.g, k.b)
    }
  }

  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  if (colorAt) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  g.computeVertexNormals()
  return g
}

export default function Road() {
  const half = ROAD_WIDTH / 2

  const { shoulder, asphalt, curbL, curbR } = useMemo(() => {
    const red = new THREE.Color('#e2595f')
    const white = new THREE.Color('#fffaf0')
    const stripe = (i) => (Math.floor(i / 3) % 2 ? red : white)
    return {
      shoulder: ribbon(-half - 2.5, half + 2.5, 0.02),
      asphalt: ribbon(-half, half, 0.05),
      curbL: ribbon(-half - 0.8, -half, 0.07, stripe),
      curbR: ribbon(half, half + 0.8, 0.07, stripe),
    }
  }, [half])

  // Dashed centre line
  const dashes = useMemo(() => {
    const length = roadCurve.getLength()
    const count = Math.floor(length / 5)
    return Array.from({ length: count }, (_, i) => i / count)
  }, [])
  const dashGeo = useMemo(() => new THREE.PlaneGeometry(0.35, 2.2).rotateX(-Math.PI / 2), [])
  const dashMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#fff3c4' }), [])
  const placeDash = useMemo(() => {
    const p = new THREE.Vector3()
    const t = new THREE.Vector3()
    return (u, d) => {
      roadCurve.getPointAt(u, p)
      roadCurve.getTangentAt(u, t)
      d.position.set(p.x, 0.08, p.z)
      d.rotation.y = Math.atan2(t.x, t.z)
    }
  }, [])

  // Checkered start / finish line at u = 0
  const start = useMemo(() => {
    const p = roadCurve.getPointAt(0)
    const t = roadCurve.getTangentAt(0)
    const c = document.createElement('canvas')
    c.width = 160
    c.height = 32
    const ctx = c.getContext('2d')
    for (let x = 0; x < 10; x++)
      for (let y = 0; y < 2; y++) {
        ctx.fillStyle = (x + y) % 2 ? '#2b2530' : '#fffaf0'
        ctx.fillRect(x * 16, y * 16, 16, 16)
      }
    const tex = new THREE.CanvasTexture(c)
    tex.magFilter = THREE.NearestFilter
    tex.colorSpace = THREE.SRGBColorSpace
    return { p, angle: Math.atan2(t.x, t.z), tex }
  }, [])

  return (
    <group>
      <mesh geometry={shoulder} receiveShadow>
        <meshStandardMaterial color="#e8cf98" roughness={1} />
      </mesh>
      <mesh geometry={asphalt} receiveShadow>
        <meshStandardMaterial color="#5b5566" roughness={0.9} />
      </mesh>
      <mesh geometry={curbL} receiveShadow>
        <meshStandardMaterial vertexColors roughness={0.8} />
      </mesh>
      <mesh geometry={curbR} receiveShadow>
        <meshStandardMaterial vertexColors roughness={0.8} />
      </mesh>
      <Instanced items={dashes} geometry={dashGeo} material={dashMat} place={placeDash} castShadow={false} />

      <mesh position={[start.p.x, 0.09, start.p.z]} rotation={[-Math.PI / 2, 0, start.angle]} receiveShadow>
        <planeGeometry args={[ROAD_WIDTH, 1.8]} />
        <meshStandardMaterial map={start.tex} />
      </mesh>
      <StartArch position={start.p} angle={start.angle} />
    </group>
  )
}

function StartArch({ position, angle }) {
  const w = ROAD_WIDTH / 2 + 1.6
  return (
    <group position={[position.x, 0, position.z]} rotation={[0, angle, 0]}>
      {[-w, w].map((x) => (
        <mesh key={x} position={[x, 2.75, 0]} castShadow>
          <boxGeometry args={[0.6, 5.5, 0.6]} />
          <meshStandardMaterial color="#fffaf0" />
        </mesh>
      ))}
      <mesh position={[0, 5.6, 0]} castShadow>
        <boxGeometry args={[w * 2 + 0.6, 1.2, 0.7]} />
        <meshStandardMaterial color="#e2595f" />
      </mesh>
    </group>
  )
}
