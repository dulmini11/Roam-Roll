import { Suspense, useMemo } from 'react'
import { useGLTF } from '@react-three/drei'
import InstancedParts from '../shared/InstancedParts'
import { bakeParts, findByName, meshesUnder, normalizeParts } from '../shared/kit'
import { lots } from './layout'

const URL = {
  tower: '/models/night/tower.glb',
  tokyo: '/models/night/tokyo.glb',
  set: '/models/night/city_set.glb',
  block: '/models/night/night_block.glb',
  london: '/models/night/london.glb',
  office: '/models/night/office.glb',
}

// kinds that get stretched to a height in metres; the rest keep their own proportions
const STRETCH = new Set(['tower', 'tokyo', 'block'])
// lower beside the track so the camera sees over them, a taller skyline further out
function heightFor(l) {
  const [a, b] = l.near < 70 ? [22, 42] : l.near < 160 ? [36, 70] : [55, 110]
  return a + l.r * (b - a)
}

// bake a whole model (or one child of it) into 1 m-long parts, ready to fit a lot
function useKind(url, childName) {
  const scene = useGLTF(url).scene
  return useMemo(() => {
    const root = childName ? findByName(scene, childName) : scene
    return normalizeParts(bakeParts(meshesUnder(root), scene, { mergeColors: true, mergeByTexture: true }), { length: 1 })
  }, [scene, childName])
}

function Kind({ url, child, items }) {
  const parts = useKind(url, child)
  const placed = useMemo(() => {
    let modelH = 0
    for (const p of parts) modelH = Math.max(modelH, p.geometry.boundingBox?.max.y ?? 1)
    return items.map(({ h, size, ...it }) => ({ ...it, scale: h ? [size, h / modelH, size] : size }))
  }, [parts, items])
  return <InstancedParts parts={parts} items={placed} />
}

/** All the city's buildings, grouped by model so each model is drawn in a few batches */
export default function Buildings() {
  const groups = useMemo(() => {
    const out = new Map()
    for (const l of lots()) {
      const [kind, child] = l.kind.split(':')
      const size = l.size * 2 * (kind === 'office' ? 1.05 : 0.92)
      const key = l.kind
      if (!out.has(key)) out.set(key, { kind, child, items: [] })
      out.get(key).items.push({ x: l.x, z: l.z, rot: l.rot, size, h: STRETCH.has(kind) ? heightFor(l) : 0 })
    }
    return [...out.values()]
  }, [])

  return groups.map((g) => (
    // each model streams in on its own, so light buildings show up first
    <Suspense key={g.kind + (g.child ?? '')} fallback={null}>
      <Kind url={URL[g.kind]} child={g.child} items={g.items} />
    </Suspense>
  ))
}
