import { useMemo } from 'react'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { CulledParts } from '../shared/InstancedParts'
import { bakeParts, meshesUnder, normalizeParts } from '../shared/kit'
import { HOUSE_SPOTS, WELL_SPOTS } from './villageLayout'

const MODELS = {
  // `hide`: ground pieces built into the files (we have our own ground)
  house: { url: '/models/village/house.glb', height: 8, hide: ['Object_54'] },
  cottage: {
    url: '/models/village/cottage.glb',
    height: 7,
    hide: ['Material_018-material'],
    // the cottage file has 5 cone pine trees around it: stacked cones (~182-186 points) on trunks (421)
    hideIf: (m) => {
      const v = m.geometry.attributes.position.count
      return (v >= 180 && v <= 188) || v === 421
    },
  },
  wooden: { url: '/models/village/wooden.glb', height: 7.5 },
  // medieval_lite: medieval.glb with fewer triangles and smaller textures (made with gltf-transform)
  medieval: { url: '/models/village/medieval_lite.glb', height: 11, hide: ['Object_860'] },
  well: { url: '/models/village/well.glb', height: 2.6 },
}

// each model baked once: plain-coloured parts merged into one (so each copy can be tinted cheaply)
function useKit(kind) {
  const { url, height, hide = [], hideIf } = MODELS[kind]
  const scene = useGLTF(url).scene
  return useMemo(() => {
    const meshes = meshesUnder(scene).filter((m) => !hide.includes(m.name) && !hideIf?.(m))
    // merge plain-coloured parts, and parts sharing a texture, so each house is only a few draws
    const parts = normalizeParts(bakeParts(meshes, scene, { mergeColors: true, mergeByTexture: true }), { height })
    // these files mark wood and stone as "metal", which renders almost black without a sky
    // reflection — houses aren't metal, so make them matte
    for (const { material: m } of parts) {
      m.metalness = 0
      m.roughness = Math.max(m.roughness ?? 1, 0.7)
      m.color.multiplyScalar(1.9) // the house models are dark; brighten them in this sunny village
      // a soft glow from the house's own texture keeps walls bright even in shade
      if (m.map) {
        m.emissive = new THREE.Color('#ffffff')
        m.emissiveMap = m.map
        m.emissiveIntensity = 0.35
      } else if (m.vertexColors) {
        m.emissive = new THREE.Color('#2a2420')
      }
      // "transmission" glass redraws the whole scene every frame it's in view; plain see-through glass is far cheaper
      if (m.transmission > 0) {
        m.transmission = 0
        m.transparent = true
        m.opacity = Math.min(m.opacity, 0.45)
        m.depthWrite = false
      }
      m.needsUpdate = true
    }
    return parts
  }, [scene, height, hide, hideIf])
}

function Kind({ kind, items }) {
  const parts = useKit(kind)
  return <CulledParts parts={parts} items={items} radius={MODELS[kind].height * 1.3} />
}

/** Your house and well models around the village, each copy in a different colour */
export default function VillageHouses() {
  const byKind = useMemo(() => {
    const out = {}
    for (const h of [...HOUSE_SPOTS, ...WELL_SPOTS]) (out[h.kind] ??= []).push(h)
    return out
  }, [])
  return Object.entries(byKind).map(([kind, items]) => <Kind key={kind} kind={kind} items={items} />)
}
