import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { seededRandom, WORLD_SIZE } from './track'

// Puffy low-poly clouds drifting slowly across the sky
export default function Clouds({ spread = WORLD_SIZE * 0.7, height = 60, count = 14, size = 1 }) {
  const group = useRef()

  const clouds = useMemo(() => {
    const rand = seededRandom(99)
    return Array.from({ length: count }, () => ({
      x: (rand() * 2 - 1) * spread,
      y: height + rand() * 25,
      z: (rand() * 2 - 1) * spread,
      s: (2 + rand() * 2.5) * size,
      speed: 0.6 + rand() * 0.8,
      puffs: Array.from({ length: 4 + Math.floor(rand() * 3) }, (_, i) => [i * 1.4 - 2.5, rand() * 0.8, rand() - 0.5, 1 + rand() * 0.8]),
    }))
  }, [spread, height, count, size])

  useFrame((_, dt) => {
    const limit = spread * 1.15
    group.current.children.forEach((c, i) => {
      c.position.x += clouds[i].speed * dt
      if (c.position.x > limit) c.position.x = -limit
    })
  })

  return (
    <group ref={group}>
      {clouds.map((c, i) => (
        <group key={i} position={[c.x, c.y, c.z]} scale={c.s}>
          {c.puffs.map(([x, y, z, r], k) => (
            <mesh key={k} position={[x, y, z]} castShadow>
              <icosahedronGeometry args={[r, 1]} />
              <meshStandardMaterial color="#ffffff" flatShading roughness={1} />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  )
}
