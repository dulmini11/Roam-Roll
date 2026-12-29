import { useMemo } from 'react'
import { CulledParts } from '../shared/InstancedParts'
import { useTreeKinds } from './models'

const wide = (it) => it.scale * 0.75 // the room a tree takes, from its height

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
      <CulledParts parts={kinds.real} farParts={kinds.realFar} distance={45} radius={wide} items={groups.real} castShadow={false} />
      <CulledParts parts={kinds.tree1} radius={wide} items={groups.tree1} />
      <CulledParts parts={kinds.tree2} radius={wide} items={groups.tree2} />
    </group>
  )
}

// clouds now live in shared/Clouds3D so other locations can use them too
export { GlbClouds } from '../shared/Clouds3D'
