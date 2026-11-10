import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { seededRandom, WORLD_SIZE } from './track'

// Puffy low-poly clouds drifting slowly across the sky
export default function Clouds() {
  const group = useRef()

  const clouds = useMemo(() => {
    const rand = seededRandom(99)
    return Array.from({ length: 14 }, () => ({
      x: (rand() * 2 - 1) * WORLD_SIZE * 0.7,
      y: 60 + rand() * 25,
      z: (rand() * 2 - 1) * WORLD_SIZE * 0.7,
      s: 2 + rand() * 2.5,
      speed: 0.6 + rand() * 0.8,
      puffs: Array.from({ length: 4 + Math.floor(rand() * 3) }, (_, i) => [i * 1.4 - 2.5, rand() * 0.8, rand() - 0.5, 1 + rand() * 0.8]),
    }))
  }, [])

  useFrame((_, dt) => {
    const limit = WORLD_SIZE * 0.8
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
