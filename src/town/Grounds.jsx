import { useMemo } from 'react'
import * as THREE from 'three'
import { useTexture } from '@react-three/drei'
import { groundMaterial } from '../shared/groundTexture'
import { GROUNDS, STANDS } from './layout'

// grassy speedway grounds inside the town, with a low wall around them
export function Grounds() {
  const turf = useTexture('/models/town/grass.jpg')
  const grass = useMemo(() => groundMaterial(turf, { size: 11, color: '#f4ffd2' }), [turf])
  const wall = useMemo(() => {
    const ring = new THREE.Shape()
    ring.absellipse(0, 0, GROUNDS.rx + 1.2, GROUNDS.rz + 1.2, 0, Math.PI * 2)
    ring.holes.push(new THREE.Path().absellipse(0, 0, GROUNDS.rx, GROUNDS.rz, 0, Math.PI * 2, true))
    const g = new THREE.ExtrudeGeometry(ring, { depth: 1.6, bevelEnabled: false, curveSegments: 96 })
    g.rotateX(-Math.PI / 2)
    return g
  }, [])
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} position-y={0.03} scale={[GROUNDS.rx, GROUNDS.rz, 1]} material={grass} receiveShadow>
        <circleGeometry args={[1, 96]} />
      </mesh>
      <mesh geometry={wall} castShadow receiveShadow>
        <meshStandardMaterial color="#e8e2d6" roughness={0.9} />
      </mesh>
    </group>
  )
}

const FACE = { north: 0, south: Math.PI, west: Math.PI / 2, east: -Math.PI / 2 }

// stepped grandstand with blue seats and a roof; built facing north (-Z), then turned to face the track
function Grandstand({ x, z, length, face }) {
  const tiers = 8
  const depth = 18
  const step = depth / tiers
  const blues = ['#2f5fb3', '#3d7bd9', '#2f5fb3', '#4a8be0']
  return (
    <group position={[x, 0, z]} rotation-y={FACE[face]}>
      {Array.from({ length: tiers }, (_, i) => {
        const h = 1.2 + i * 1.1
        return (
          <group key={i} position={[0, 0, -depth / 2 + step * i + step / 2]}>
            <mesh position-y={h / 2} castShadow receiveShadow>
              <boxGeometry args={[length, h, step]} />
              <meshStandardMaterial color="#d4cfc6" />
            </mesh>
            <mesh position={[0, h + 0.2, -step * 0.15]}>
              <boxGeometry args={[length - 1, 0.4, step * 0.5]} />
              <meshStandardMaterial color={blues[i % blues.length]} />
            </mesh>
          </group>
        )
      })}
      {/* back wall, roof and its posts */}
      <mesh position={[0, (tiers * 1.1 + 7) / 2, depth / 2]} castShadow>
        <boxGeometry args={[length, tiers * 1.1 + 7, 0.6]} />
        <meshStandardMaterial color="#e8e2d6" />
      </mesh>
      <mesh position={[0, tiers * 1.1 + 7, 0]} rotation-x={0.06} castShadow>
        <boxGeometry args={[length + 2, 0.6, depth + 2]} />
        <meshStandardMaterial color="#f4f2ee" />
      </mesh>
      <mesh position={[0, tiers * 1.1 + 6.6, -depth / 2 - 0.9]}>
        <boxGeometry args={[length + 2, 0.5, 0.3]} />
        <meshStandardMaterial color="#e2453f" />
      </mesh>
      {Array.from({ length: Math.floor(length / 15) + 1 }, (_, i) => (
        <mesh key={i} position={[-length / 2 + i * 15, (tiers * 1.1 + 7) / 2, -depth / 2 + 0.5]} castShadow>
          <boxGeometry args={[0.5, tiers * 1.1 + 7, 0.5]} />
          <meshStandardMaterial color="#8d8a85" />
        </mesh>
      ))}
    </group>
  )
}

export function Grandstands() {
  return STANDS.map((s, i) => <Grandstand key={i} {...s} />)
}
