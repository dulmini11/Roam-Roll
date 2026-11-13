import { useMemo } from 'react'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { carPackVariants, findByName, meshesUnder, bakeParts, normalizeParts, variantsFromChildren } from '../shared/kit'

const URL = {
  maple: '/models/island/maple_tree.glb',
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
      m.emissive.set(0x000000) // the maple leaves glow grey-white otherwise
      m.emissiveMap = null
    }
    m.needsUpdate = true
  }
  return parts
}

/** Tree models, each 1 m tall (scale = height in metres) */
export function useTreeKinds() {
  const maple = useGLTF(URL.maple).scene
  const low = useGLTF(URL.trees).scene
  return useMemo(() => {
    // the maple file also has a ground patch — use only the tree itself
    const mapleTree = normalizeParts(bakeParts(meshesUnder(findByName(maple, 'instance_0')), maple, { cutout: true, doubleSide: true }), {
      height: 1,
    })
    const [tree1, tree2] = variantsFromChildren(low, 'RootNode', { cutout: true, height: 1 })
    return { maple: fixTreeMaterials(mapleTree), tree1: fixTreeMaterials(tree1), tree2: fixTreeMaterials(tree2) }
  }, [maple, low])
}

/** Cloud model, 1 m long */
export function useCloud() {
  const scene = useGLTF(URL.cloud).scene
  return useMemo(() => {
    const parts = normalizeParts(bakeParts(meshesUnder(scene), scene, { doubleSide: true }), { length: 1 })
    return parts.map(({ geometry, material }) => ({
      geometry,
      // use the cloud texture as a see-through mask: bright = white cloud, dark = clear sky
      material: new THREE.MeshBasicMaterial({
        color: '#ffffff',
        alphaMap: material.map ?? material.emissiveMap,
        transparent: true,
        opacity: 0.95,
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
