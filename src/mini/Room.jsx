import { useMemo } from 'react'
import * as THREE from 'three'
import { FLOOR_Y, ROOM } from './layout'

const { w: W, d: D, h: H } = ROOM

// large triangle tiles in blue, white and charcoal
function floorTexture() {
  const c = document.createElement('canvas')
  c.width = c.height = 512
  const ctx = c.getContext('2d')
  ctx.fillStyle = '#0b0d11'
  ctx.fillRect(0, 0, 512, 512)
  const tri = (pts, fill) => {
    ctx.beginPath()
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)))
    ctx.closePath()
    ctx.fillStyle = fill
    ctx.fill()
    ctx.strokeStyle = '#20272e'
    ctx.lineWidth = 3
    ctx.stroke()
  }
  tri([[0, 0], [256, 0], [128, 200]], '#07263d')
  tri([[256, 0], [384, 200], [128, 200]], '#061a2c')
  tri([[128, 200], [384, 200], [256, 400]], '#454e55')
  tri([[384, 200], [512, 400], [256, 400]], '#07263d')
  tri([[0, 400], [128, 200], [256, 400]], '#0f1217')
  tri([[256, 0], [512, 0], [384, 200]], '#0f1217')
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(4, 5)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

// dark wall panels with pale seams
function wallTexture(rx, ry) {
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const ctx = c.getContext('2d')
  ctx.fillStyle = '#6d747b'
  ctx.fillRect(0, 0, 256, 256)
  ctx.fillStyle = '#15181d'
  ctx.fillRect(3, 3, 250, 250)
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(rx, ry)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

/** The dark showroom around the table */
export default function Room() {
  const t = useMemo(() => ({ floor: floorTexture(), back: wallTexture(10, 3), side: wallTexture(12, 3) }), [])
  const y = FLOOR_Y + H / 2
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} position-y={FLOOR_Y}>
        <planeGeometry args={[W, D]} />
        <meshStandardMaterial map={t.floor} roughness={0.35} metalness={0.2} />
      </mesh>
      {[[0, -D / 2, 0, W, t.back], [0, D / 2, Math.PI, W, t.back], [-W / 2, 0, Math.PI / 2, D, t.side], [W / 2, 0, -Math.PI / 2, D, t.side]].map(([x, z, r, w, map], i) => (
        <mesh key={i} position={[x, y, z]} rotation-y={r}>
          <planeGeometry args={[w, H]} />
          <meshStandardMaterial map={map} roughness={0.4} metalness={0.2} />
        </mesh>
      ))}
      <mesh rotation-x={Math.PI / 2} position-y={FLOOR_Y + H}>
        <planeGeometry args={[W, D]} />
        <meshStandardMaterial color="#0b0d11" roughness={0.9} />
      </mesh>
      {/* big screen on the far wall with one blue line, and lit glass cabinets beside it */}
      <group position={[150, 60, -D / 2 + 6]}>
        <mesh>
          <boxGeometry args={[210, 112, 6]} />
          <meshStandardMaterial color="#050608" roughness={0.12} metalness={0.4} />
        </mesh>
        <mesh position={[0, -34, 3.4]}>
          <planeGeometry args={[150, 1.6]} />
          <meshBasicMaterial color={[0.5, 1.9, 2.6]} toneMapped={false} />
        </mesh>
      </group>
      {[-300, -215, -130].map((x) => (
        <group key={x} position={[x, 22, -D / 2 + 14]}>
          <mesh>
            <boxGeometry args={[76, 160, 24]} />
            <meshStandardMaterial color="#11303d" emissive="#0b2f40" emissiveIntensity={0.9} roughness={0.1} metalness={0.3} />
          </mesh>
          {[-40, 5, 50].map((h) => (
            <mesh key={h} position={[0, h, 12.4]}>
              <planeGeometry args={[70, 1.2]} />
              <meshBasicMaterial color={[1.5, 0.95, 0.5]} toneMapped={false} />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  )
}
