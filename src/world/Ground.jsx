import { useMemo } from 'react'
import * as THREE from 'three'
import { ROAD_WIDTH, WORLD_SIZE, distanceToRoad, seededRandom } from './track'

// Flat grass field with gentle colour variation, plus low-poly hills around the edge
export default function Ground() {
  const geometry = useMemo(() => {
    const g = new THREE.PlaneGeometry(WORLD_SIZE * 2, WORLD_SIZE * 2, 120, 120)
    g.rotateX(-Math.PI / 2)
    const pos = g.attributes.position
    const colors = []
    // one even grass colour, matching the grass carpet so the whole field reads as grass
    const a = new THREE.Color('#7ab24d')
    const b = new THREE.Color('#74ac49')
    const c = new THREE.Color()
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i)
      const z = pos.getZ(i)
      const n = (Math.sin(x * 0.08) + Math.cos(z * 0.07) + Math.sin((x + z) * 0.03)) / 3
      c.copy(a).lerp(b, n * 0.5 + 0.5)
      colors.push(c.r, c.g, c.b)
      // raise terrain gently outside the playable area
      const edge = Math.max(Math.abs(x), Math.abs(z)) - WORLD_SIZE / 2
      if (edge > 0) pos.setY(i, edge * 0.25 + Math.sin(x * 0.1) * Math.cos(z * 0.1) * edge * 0.05)
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
    g.computeVertexNormals()
    return g
  }, [])

  const hills = useMemo(() => {
    const rand = seededRandom(42)
    const list = []
    const half = WORLD_SIZE / 2
    for (let i = 0; i < 26; i++) {
      const angle = (i / 26) * Math.PI * 2 + rand() * 0.2
      let dist = half + 15 + rand() * 30
      const s = 18 + rand() * 22
      // never let a hill cover the road: slide it outward until there's grass between them
      while (distanceToRoad(Math.cos(angle) * dist, Math.sin(angle) * dist) < s + ROAD_WIDTH / 2 + 6) dist += 3
      list.push({
        x: Math.cos(angle) * dist,
        z: Math.sin(angle) * dist,
        s,
        h: 0.35 + rand() * 0.4,
        rot: rand() * Math.PI,
        color: rand() > 0.5 ? '#6fb456' : '#80c463',
      })
    }
    return list
  }, [])

  return (
    <group>
      <mesh geometry={geometry} receiveShadow>
        <meshStandardMaterial vertexColors roughness={1} />
      </mesh>
      {hills.map((h, i) => (
        <mesh
          key={i}
          position={[h.x, 0, h.z]}
          rotation={[0, h.rot, 0]}
          scale={[h.s, h.s * h.h, h.s]}
          receiveShadow
        >
          <icosahedronGeometry args={[1, 1]} />
          <meshStandardMaterial color={h.color} flatShading roughness={1} />
        </mesh>
      ))}
    </group>
  )
}
