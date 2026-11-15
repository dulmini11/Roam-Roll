import { Suspense, useMemo } from 'react'
import * as THREE from 'three'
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

// glass towers in a few different tints, so they don't all look the same
const TOWER_TINTS = ['#ffffff', '#c9dbff', '#ffe0c2', '#d2f5e4', '#e6d6ff']

// kinds that get stretched to a height in metres; the rest keep their own proportions
const STRETCH = new Set(['tower', 'tokyo', 'block'])
// lower beside the track so the camera sees over them, a taller skyline further out
function heightFor(l) {
  const [a, b] = l.near < 70 ? [22, 42] : l.near < 160 ? [36, 70] : [55, 110]
  return a + l.r * (b - a)
}

// bake a whole model (or one child of it) into 1 m-long parts, ready to fit a lot
function useKind(url, childName, glow) {
  const scene = useGLTF(url).scene
  return useMemo(() => {
    const root = childName ? findByName(scene, childName) : scene
    return nightLift(normalizeParts(bakeParts(meshesUnder(root), scene, { mergeColors: true, mergeByTexture: true }), { length: 1 }), glow)
  }, [scene, childName, glow])
}

// some models are near-black at night (dark walls, unlit textures): give them a faint glow of their own
function nightLift(parts, glow = 1) {
  for (const { material: m } of parts) {
    if (m.emissive && m.emissive.getHex() !== 0) {
      if (m.emissiveMap) m.emissiveIntensity *= glow // already lit (window textures)
      continue
    }
    if (m.color && !m.vertexColors && m.color.r + m.color.g + m.color.b < 0.15) m.color.setRGB(0.07, 0.075, 0.09)
    if (m.map) {
      m.emissiveMap = m.map
      m.emissive = new THREE.Color('#2a3040')
    } else m.emissive = new THREE.Color('#151a26')
    m.needsUpdate = true
  }
  return parts
}

function Kind({ url, child, items, glow }) {
  const parts = useKind(url, child, glow)
  const placed = useMemo(() => {
    let modelH = 0
    for (const p of parts) modelH = Math.max(modelH, p.geometry.boundingBox?.max.y ?? 1)
    return items.map(({ h, grow, size, ...it }) => ({ ...it, scale: h ? [size, h / modelH, size] : grow ? [size, size * grow, size] : size }))
  }, [parts, items])
  return <InstancedParts parts={parts} items={placed} />
}

/** All the city's buildings, grouped by model so each model is drawn in a few batches */
export default function Buildings() {
  const groups = useMemo(() => {
    const out = new Map()
    for (const l of lots()) {
      const [kind, child] = l.kind.split(':')
      if (kind === 'mural') continue // drawn by Murals
      const size = l.size * 2 * 0.92
      const key = l.kind
      if (!out.has(key)) out.set(key, { kind, child, items: [] })
      out.get(key).items.push({
        x: l.x,
        z: l.z,
        rot: kind === 'office' ? l.face : l.rot, // offices have one glass front: turned out to the street
        size,
        h: STRETCH.has(kind) ? heightFor(l) : 0,
        grow: kind === 'office' ? 1 + l.r * (l.near < 70 ? 0.4 : 1.4) : 0, // offices: low by the track, taller behind
        color: kind === 'tower' ? TOWER_TINTS[Math.floor(l.r * 97) % TOWER_TINTS.length] : undefined,
      })
    }
    return [...out.values()]
  }, [])

  return groups.map((g) => (
    // each model streams in on its own, so light buildings show up first
    <Suspense key={g.kind + (g.child ?? '')} fallback={null}>
      <Kind url={URL[g.kind]} child={g.child} items={g.items} glow={g.kind === 'office' ? 2.2 : 1} />
    </Suspense>
  ))
}
