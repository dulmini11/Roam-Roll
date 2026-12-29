import { useMemo } from 'react'
import { useTexture } from '@react-three/drei'
import { CulledParts } from '../shared/InstancedParts'
import { FRONTS, buildKind, frontUrl, useFronts } from '../town/buildings'
import { OWN_MAKE } from './kinds'
import { OWN_KIT, city, kitOf } from './layout'

useTexture.preload(FRONTS.map(frontUrl))

/** Every building in the city: one shape per kind, drawn once per copy that is in view */
export default function Buildings() {
  const materials = useFronts()
  useMemo(() => {
    // the shop windows are lit inside, so they don't look closed in the shade
    const m = materials.shops
    m.emissive.set('#ffe9c8')
    m.emissiveMap = m.map
    m.emissiveIntensity = 0.55
  }, [materials])
  const kinds = useMemo(() => {
    const byKind = group(city().buildings)
    return [...byKind].map(([kind, items]) => {
      const { w, d, roof } = kitOf(kind)
      const parts = (OWN_KIT[kind] ? buildKind(kind, OWN_KIT[kind], OWN_MAKE[kind]) : buildKind(kind)).map(({ name, geometry }) => ({ geometry, material: materials[name] }))
      return { kind, items, parts, room: Math.hypot(w, d, roof * 1.3) * 0.75 + 6 }
    })
  }, [materials])
  return kinds.map((k) => <CulledParts key={k.kind} parts={k.parts} items={k.items} radius={k.room} />)
}

function group(list) {
  const m = new Map()
  for (const b of list) m.set(b.kind, [...(m.get(b.kind) ?? []), b])
  return m
}
