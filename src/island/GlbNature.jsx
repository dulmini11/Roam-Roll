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
    const g = { real: [], tree1: [], tree2: [] }
    for (const t of spots) {
      const kind = t.r < 0.2 ? 'real' : t.r < 0.6 ? 'tree1' : 'tree2'
      const height = kind === 'real' ? 6 + t.size * 7 : 4 + t.size * 6
      g[kind].push({ x: t.x, z: t.z, rot: t.s * Math.PI * 2, scale: height })
    }
    return g
  }, [spots])

  return (
    <group>
      {/* real trees are detailed (11k triangles each): no shadow pass keeps the frame rate up */}
      <InstancedParts parts={kinds.real} items={groups.real} castShadow={false} />
      <InstancedParts parts={kinds.tree1} items={groups.tree1} />
      <InstancedParts parts={kinds.tree2} items={groups.tree2} />
    </group>
  )
}

/** Clouds from your cloud .glb, drifting slowly high above the island */
export function GlbClouds({ count = 18, radius = 430, height = 55 }) {
  const parts = useCloud()
  const refs = useRef([])
  const clouds = useMemo(() => {
    const rand = seededRandom(41)
    return Array.from({ length: count }, () => ({
      // spread around the island, over the sea, so they frame the view without hiding the track
      ...(() => {
        const a = rand() * Math.PI * 2
        const r = radius * (0.85 + rand() * 0.5)
        return { x: Math.cos(a) * r * 1.2, z: Math.sin(a) * r * 0.85 }
      })(),
      y: height + rand() * 60,
      size: 45 + rand() * 50,
      rot: rand() * Math.PI * 2,
      speed: 2 + rand() * 3,
    }))
  }, [count, radius, height])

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
    const limit = radius * 1.9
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
