import { useMemo } from 'react'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { carPackVariants, meshesUnder, bakeParts, normalizeParts, variantsFromChildren } from '../shared/kit'

const URL = {
  realTree: '/models/island/real_tree.glb',
  trees: '/models/island/tree_low_poly.glb',
  cloud: '/models/island/cloud.glb',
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
    return { real: fixTreeMaterials(realTree), tree1: fixTreeMaterials(tree1), tree2: fixTreeMaterials(tree2) }
  }, [real, low])
}

/** Your cloud model (stacked soft puff cards), scaled to 1 m long */
export function useCloud() {
  const scene = useGLTF(URL.cloud).scene
  return useMemo(() => {
    const parts = normalizeParts(bakeParts(meshesUnder(scene), scene, { doubleSide: true }), { length: 1 })
    // The puff shape is in the texture's transparency. Lit + pre-multiplied it renders grey-black,
    // so draw it unlit pure white and use the texture only as the shape.
    return parts.map(({ geometry, material }) => ({
      geometry,
      material: new THREE.MeshBasicMaterial({
        color: '#ffffff',
        alphaMap: material.map,
        transparent: true,
        opacity: 0.12,
        depthWrite: false,
        side: THREE.DoubleSide,
        fog: false,
      }),
    }))
  }, [scene])
}

/** Car models, each 4.4 m long with the long side along Z */
export function useCars() {
  const pack = useGLTF(URL.carPack).scene
  const sport = useGLTF(URL.sport).scene
  return useMemo(
    () => ({
      family: carPackVariants(pack, { length: 4.4, alongZ: true }),
      sport: variantsFromChildren(sport, 'GLTF_SceneRootNode', { length: 4.6, alongZ: true }),
    }),
    [pack, sport]
  )
}
