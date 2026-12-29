import { useMemo } from 'react'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { softLeaves } from '../shared/softLeaves'
import { fewerLeaves, rougher, roughParts } from '../shared/farShapes'
import { carPackVariants, meshesUnder, bakeParts, normalizeParts, variantsFromChildren } from '../shared/kit'

const URL = {
  realTree: '/models/island/real_tree.glb',
  trees: '/models/island/tree_low_poly.glb',
  carPack: '/models/island/car_pack.glb',
  sport: '/models/island/sport_car.glb',
}
Object.values(URL).forEach((u) => useGLTF.preload(u))

// clean up material settings that look wrong in our lighting
function fixTreeMaterials(parts) {
  for (const { material: m } of parts) {
    m.opacity = 1 // these files fade the leaves, which turns them grey
    if (m.emissiveMap || (m.emissive && m.emissive.getHex() !== 0)) {
      m.emissive.set(0x000000) // some leaves glow grey-white otherwise
      m.emissiveMap = null
    }
    m.color.setRGB(1.25, 1.9, 1) // the leaf pictures are brownish: lift them to a fresh green
    softLeaves(m, 0.6)
    m.needsUpdate = true
  }
  return parts
}

/** Tree models, each 1 m tall (scale = height in metres) */
export function useTreeKinds() {
  const real = useGLTF(URL.realTree).scene
  const low = useGLTF(URL.trees).scene
  return useMemo(() => {
    const [realTree] = variantsFromChildren(real, 'RootNode', { cutout: true, height: 1 })
    const [tree1, tree2] = variantsFromChildren(low, 'RootNode', { cutout: true, height: 1 })
    const trees = fixTreeMaterials(realTree)
    // seen from further away: a rougher trunk, and a third of the leaves, each bigger
    const realFar = trees.map(({ geometry, material }) => ({
      material,
      geometry: /leaf/i.test(material.name) ? fewerLeaves(geometry, 3, 1.65) : rougher(geometry, 0.02),
    }))
    return { real: trees, realFar, tree1: fixTreeMaterials(tree1), tree2: fixTreeMaterials(tree2) }
  }, [real, low])
}

/** Car models, each 4.4 m long with the long side along Z */
export function useCars() {
  const pack = useGLTF(URL.carPack).scene
  const sport = useGLTF(URL.sport).scene
  return useMemo(() => {
    const family = carPackVariants(pack, { length: 4.4, alongZ: true })
    return {
      family,
      familyFar: family.map((parts) => roughParts(parts, 0.14)),
      sport: variantsFromChildren(sport, 'GLTF_SceneRootNode', { length: 4.6, alongZ: true }),
    }
  }, [pack, sport])
}
