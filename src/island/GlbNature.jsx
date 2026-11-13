import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import InstancedParts from '../shared/InstancedParts'
import { seededRandom } from '../world/track'
import { useCloud, useTreeKinds } from './models'

/**
 * Trees from your .glb models, in mixed sizes.
 * spots: { x, z, r, s, size } — `size` sets the height, `r` picks the tree type.
 */
export function GlbTrees({ spots }) {
  const kinds = useTreeKinds()
  const groups = useMemo(() => {
    const g = { maple: [], tree1: [], tree2: [] }
    for (const t of spots) {
      const kind = t.r < 0.12 ? 'maple' : t.r < 0.56 ? 'tree1' : 'tree2'
      const height = kind === 'maple' ? 5 + t.size * 7 : 4 + t.size * 6
      g[kind].push({ x: t.x, z: t.z, rot: t.s * Math.PI * 2, scale: height })
    }
    return g
  }, [spots])

  return (
    <group>
      {/* maples are detailed (12k triangles each): no shadow pass keeps the frame rate up */}
      <InstancedParts parts={kinds.maple} items={groups.maple} castShadow={false} />
      <InstancedParts parts={kinds.tree1} items={groups.tree1} />
      <InstancedParts parts={kinds.tree2} items={groups.tree2} />
    </group>
  )
}

/** Clouds from your cloud .glb, drifting slowly high above the island */
export function GlbClouds({ count = 16, spread = 700, height = 290 }) {
  const parts = useCloud()
  const refs = useRef([])
  const clouds = useMemo(() => {
    const rand = seededRandom(41)
    return Array.from({ length: count }, () => ({
      x: (rand() * 2 - 1) * spread,
      y: height + rand() * 70,
      z: (rand() * 2 - 1) * spread * 0.8,
      size: 50 + rand() * 60,
      rot: rand() * Math.PI * 2,
      speed: 2 + rand() * 3,
    }))
  }, [count, spread, height])

  const dummy = useMemo(() => new THREE.Object3D(), [])
  const write = () => {
    clouds.forEach((c, i) => {
      dummy.position.set(c.x, c.y, c.z)
      dummy.rotation.set(0, c.rot, 0)
      dummy.scale.setScalar(c.size)
      dummy.updateMatrix()
      refs.current.forEach((m) => m && m.setMatrixAt(i, dummy.matrix))
    })
    refs.current.forEach((m) => m && (m.instanceMatrix.needsUpdate = true))
  }
  useLayoutEffect(() => {
    write()
    refs.current.forEach((m) => m && m.computeBoundingSphere())
  })
  useFrame((_, dt) => {
    const limit = spread * 1.3
    clouds.forEach((c) => {
      c.x += c.speed * dt
      if (c.x > limit) c.x = -limit
    })
    write()
  })

  return parts.map((p, i) => (
    <instancedMesh
      key={i}
      ref={(el) => (refs.current[i] = el)}
      args={[p.geometry, p.material, clouds.length]}
      frustumCulled={false}
    />
  ))
}
