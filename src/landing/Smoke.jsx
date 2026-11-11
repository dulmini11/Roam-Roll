import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { seededRandom } from '../world/track'

// Soft billowy smoke cloud: fractal value noise, faded out toward the edges
function makeSmokeTexture(seed) {
  const size = 256
  const c = document.createElement('canvas')
  c.width = c.height = size
  const ctx = c.getContext('2d')
  const img = ctx.createImageData(size, size)
  const rand = seededRandom(seed)

  // random lattice for value noise
  const G = 64
  const grid = new Float32Array(G * G).map(() => rand())
  const lerp = (a, b, t) => a + (b - a) * t
  const smooth = (t) => t * t * (3 - 2 * t)
  const noise = (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y)
    const xf = smooth(x - xi), yf = smooth(y - yi)
    const v = (i, j) => grid[((yi + j) & (G - 1)) * G + ((xi + i) & (G - 1))]
    return lerp(lerp(v(0, 0), v(1, 0), xf), lerp(v(0, 1), v(1, 1), xf), yf)
  }
  const fbm = (x, y) => {
    let sum = 0, amp = 0.5, f = 1
    for (let o = 0; o < 5; o++) {
      sum += noise(x * f, y * f) * amp
      amp *= 0.5
      f *= 2
    }
    return sum
  }

  const ox = rand() * 50, oy = rand() * 50
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size, v = y / size
      const d = Math.hypot(u - 0.5, v - 0.5) * 2 // 0 centre → 1 edge
      const falloff = Math.max(0, 1 - d) ** 1.6
      // warp the lookup a little so the shapes swirl instead of looking blotchy
      const w = fbm(u * 3 + ox, v * 3 + oy)
      const n = fbm(u * 4 + w * 1.8 + ox, v * 4 + w * 1.8 + oy)
      const a = Math.min(1, Math.max(0, (n - 0.32) * 2.4)) * falloff
      const i = (y * size + x) * 4
      img.data[i] = img.data[i + 1] = img.data[i + 2] = 255
      img.data[i + 3] = a * 255
    }
  }
  ctx.putImageData(img, 0, 0)

  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

const COLORS = ['#8b5cf6', '#ff2e4d', '#a78bfa', '#ff5470', '#6d28d9']

/** Glowing coloured smoke that slowly swirls around and behind the car */
export default function Smoke({ count = 14, radius = 4 }) {
  const group = useRef()
  const textures = useMemo(() => [1, 2, 3, 4].map(makeSmokeTexture), [])

  const puffs = useMemo(() => {
    const rand = seededRandom(9)
    return Array.from({ length: count }, (_, i) => {
      const angle = (i / count) * Math.PI * 2 + rand() * 0.4
      const r = radius * (0.75 + rand() * 0.6)
      return {
        x: Math.cos(angle) * r,
        z: Math.sin(angle) * r * 0.6 - 1, // low ground mist around the car
        y: 0.15 + rand() * 0.35,
        scale: 2.6 + rand() * 1.8,
        spin: (rand() - 0.5) * 0.12,
        drift: 0.15 + rand() * 0.25,
        phase: rand() * Math.PI * 2,
        tex: textures[i % textures.length],
        color: COLORS[i % COLORS.length],
        opacity: 0.1 + rand() * 0.1,
      }
    })
  }, [count, radius, textures])

  useFrame(({ clock, camera }) => {
    const t = clock.elapsedTime
    group.current.children.forEach((m, i) => {
      const p = puffs[i]
      m.quaternion.copy(camera.quaternion) // always face the camera
      m.rotateZ(p.phase + t * p.spin)
      m.position.set(
        p.x + Math.sin(t * p.drift + p.phase) * 0.6,
        p.y + Math.sin(t * p.drift * 0.7 + p.phase) * 0.08,
        p.z + Math.cos(t * p.drift + p.phase) * 0.4
      )
      m.material.opacity = p.opacity * (0.75 + Math.sin(t * 0.5 + p.phase) * 0.25)
    })
  })

  return (
    <group ref={group}>
      {puffs.map((p, i) => (
        <mesh key={i} scale={[p.scale * 1.8, p.scale * 0.55, 1]} renderOrder={-1}>
          <planeGeometry args={[1, 1]} />
          <meshBasicMaterial
            map={p.tex}
            color={p.color}
            transparent
            opacity={p.opacity}
            depthWrite={false}
            blending={THREE.AdditiveBlending}
            toneMapped={false}
          />
        </mesh>
      ))}
    </group>
  )
}
