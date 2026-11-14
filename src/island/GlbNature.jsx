import { useMemo } from 'react'
import InstancedParts from '../shared/InstancedParts'
import { useTreeKinds } from './models'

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

// clouds now live in shared/Clouds3D so other locations can use them too
export { GlbClouds } from '../shared/Clouds3D'
