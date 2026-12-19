import { useMemo } from 'react'
import * as THREE from 'three'
import { useGLTF } from '@react-three/drei'
import InstancedParts from '../shared/InstancedParts'
import { bakeParts, meshesUnder, normalizeParts } from '../shared/kit'
import { lots } from './layout'

const TOWER = '/models/night/tower.glb'

// the same tower in a few different tints, so they don't all look the same
const TINTS = ['#ffffff', '#c9dbff', '#ffe0c2', '#d2f5e4', '#e6d6ff']

// some models are near-black at night (dark walls, unlit textures): give them a faint glow of their own
function nightLift(parts) {
  for (const { material: m } of parts) {
    if (m.emissive && m.emissive.getHex() !== 0) continue // already lit (window textures)
    if (m.color && !m.vertexColors && m.color.r + m.color.g + m.color.b < 0.15) m.color.setRGB(0.07, 0.075, 0.09)
    if (m.map) {
      m.emissiveMap = m.map
      m.emissive = new THREE.Color('#2a3040')
    } else m.emissive = new THREE.Color('#151a26')
    m.needsUpdate = true
  }
  return parts
}

/** The tall lit towers of the skyline (all other buildings: RealBuildings and Murals) */
export default function Buildings() {
  const { scene } = useGLTF(TOWER)
  const parts = useMemo(
    () => nightLift(normalizeParts(bakeParts(meshesUnder(scene), scene, { mergeColors: true, mergeByTexture: true }), { length: 1 })),
    [scene]
  )
  const items = useMemo(() => {
    let modelH = 0
    for (const p of parts) modelH = Math.max(modelH, p.geometry.boundingBox?.max.y ?? 1)
    return lots()
      .filter((l) => l.kind === 'tower')
      .map((l) => {
        const size = l.size * 2 * 0.92
        const h = l.near < 160 ? 36 + l.r * 34 : 55 + l.r * 55
        return { x: l.x, z: l.z, rot: l.rot, scale: [size, h / modelH, size], color: TINTS[Math.floor(l.r * 97) % TINTS.length] }
      })
  }, [parts])
  return <InstancedParts parts={parts} items={items} />
}
