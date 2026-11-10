import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { LAKE, seededRandom } from './track'

// Pond with sandy rim, gently moving water, lily pads and a little dock
export default function Lake() {
  const water = useRef()

  const pads = useMemo(() => {
    const rand = seededRandom(5)
    return Array.from({ length: 12 }, () => {
      const a = rand() * Math.PI * 2
      const r = rand() * (LAKE.radius - 5)
      return { x: Math.cos(a) * r, z: Math.sin(a) * r, s: 0.6 + rand() * 0.8, rot: rand() * 6 }
    })
  }, [])

  const waterGeo = useMemo(() => new THREE.RingGeometry(0, LAKE.radius, 64, 16).rotateX(-Math.PI / 2), [])
  const base = useMemo(() => Float32Array.from(waterGeo.attributes.position.array), [waterGeo])

  useFrame(({ clock }) => {
    const pos = water.current.geometry.attributes.position
    const t = clock.elapsedTime
    for (let i = 0; i < pos.count; i++) {
      const x = base[i * 3]
      const z = base[i * 3 + 2]
      pos.setY(i, Math.sin(x * 0.4 + t * 1.2) * 0.04 + Math.cos(z * 0.35 + t) * 0.04)
    }
    pos.needsUpdate = true
  })

  return (
    <group position={[LAKE.x, 0, LAKE.z]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]} receiveShadow>
        <ringGeometry args={[LAKE.radius - 0.5, LAKE.radius + 2.5, 48]} />
        <meshStandardMaterial color="#f1dca6" roughness={1} />
      </mesh>
      <mesh ref={water} geometry={waterGeo} position={[0, 0.2, 0]} receiveShadow>
        <meshStandardMaterial color="#5ec4e0" roughness={0.2} metalness={0.1} transparent opacity={0.92} />
      </mesh>

      {pads.map((p, i) => (
        <mesh key={i} position={[p.x, 0.22, p.z]} rotation={[-Math.PI / 2, 0, p.rot]} scale={p.s}>
          <circleGeometry args={[0.8, 10, 0.4, Math.PI * 1.8]} />
          <meshStandardMaterial color="#4f9e4a" side={THREE.DoubleSide} />
        </mesh>
      ))}

      {/* dock */}
      <group position={[0, 0, LAKE.radius - 3]} rotation={[0, 0, 0]}>
        <mesh position={[0, 0.5, 0]} castShadow receiveShadow>
          <boxGeometry args={[3, 0.25, 8]} />
          <meshStandardMaterial color="#b07a52" />
        </mesh>
        {[-1.3, 1.3].map((x) =>
          [-3.5, 0, 3.5].map((z) => (
            <mesh key={`${x}${z}`} position={[x, 0.3, z]} castShadow>
              <cylinderGeometry args={[0.15, 0.15, 1, 6]} />
              <meshStandardMaterial color="#8a5a3c" />
            </mesh>
          ))
        )}
      </group>
    </group>
  )
}
