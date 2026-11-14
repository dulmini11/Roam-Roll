import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { bakeParts, meshesUnder, normalizeParts } from '../shared/kit'
import { seededRandom } from '../world/track'

const URL_A = '/models/island/balloon_a.glb' // light balloon (its logo texture is replaced)
const URL_B = '/models/island/balloon_b.glb' // detailed balloon (only the visible parts are used)
useGLTF.preload(URL_A)
useGLTF.preload(URL_B)

// colour schemes for the light balloon: base, three step shades, band
const PALETTES = [
  ['#c81d25', '#ff7b00', '#ffb703', '#ffe066', '#fff3d6'],
  ['#5b1a8a', '#9d4edd', '#c77dff', '#ffb3ec', '#fdf0ff'],
  ['#1b5e20', '#43a047', '#9ccc65', '#e6ee9c', '#f9fbe7'],
  ['#0b4f6c', '#01baef', '#20bf55', '#a0eec0', '#effffa'],
  ['#14213d', '#fca311', '#ffd166', '#ffe8b0', '#ffffff'],
  ['#e63946', '#457b9d', '#a8dadc', '#f1faee', '#ffffff'],
  ['#212121', '#ffc300', '#ffd60a', '#fff3b0', '#ffffff'],
]
// tints for the detailed balloon's colourful envelope (multiplies its colours)
const TINTS = ['#ffffff', '#ffd1e6', '#c9e6ff']

/**
 * Envelope texture in the same layout as the model's original one —
 * stepped diamond bands around a plain light stripe — but with no logo text.
 */
function envelopeTexture([base, a, b, c, band]) {
  const S = 1024
  const cv = document.createElement('canvas')
  cv.width = cv.height = S
  const ctx = cv.getContext('2d')
  ctx.fillStyle = base
  ctx.fillRect(0, 0, S, S)
  const top = 512
  const bottom = 716
  ctx.fillStyle = band
  ctx.fillRect(0, top, S, bottom - top)
  const block = S / 24
  const heights = [1, 2, 3, 4, 3, 2]
  const shades = [c, b, a, a]
  for (let i = 0; i < 24; i++) {
    const h = heights[i % heights.length]
    for (let k = 1; k <= h; k++) {
      ctx.fillStyle = shades[k - 1]
      ctx.fillRect(i * block, top - k * block * 1.2, block + 1, block * 1.2 + 1) // steps above the stripe
      ctx.fillRect(i * block, bottom + (k - 1) * block * 1.2, block + 1, block * 1.2 + 1) // mirrored below
    }
  }
  const tex = new THREE.CanvasTexture(cv)
  tex.flipY = false // glTF textures are not flipped
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

function useBalloonKinds() {
  const a = useGLTF(URL_A).scene
  const b = useGLTF(URL_B).scene
  return useMemo(() => {
    // light balloon: one set of parts per colour scheme, envelope gets the new texture
    const baseA = normalizeParts(bakeParts(meshesUnder(a), a), { height: 1 })
    const kindsA = PALETTES.map((pal) => {
      const tex = envelopeTexture(pal)
      return baseA.map((p) =>
        p.material.name === 'Material' ? { geometry: p.geometry, material: Object.assign(p.material.clone(), { map: tex }) } : p
      )
    })

    // detailed balloon: keep only envelope, apron, basket and ropes (~38k of 580k triangles)
    const keep = new Set(['Shell', 'Apron', 'Basket', 'Basket_bottom', 'Rope'])
    const meshes = meshesUnder(b).filter((m) => keep.has([m.material].flat()[0]?.name))
    const baseB = normalizeParts(bakeParts(meshes, b), { height: 1 })
    const kindsB = TINTS.map((tint) =>
      baseB.map((p) => (p.material.name === 'Shell' ? { geometry: p.geometry, material: Object.assign(p.material.clone(), { color: new THREE.Color(tint) }) } : p))
    )
    return [...kindsA, ...kindsB]
  }, [a, b])
}

/** 20 balloons around the island: mixed sizes, colours and heights, gently bobbing */
const LAYOUT = (() => {
  const rand = seededRandom(73)
  return Array.from({ length: 20 }, (_, i) => {
    const angle = (i / 20) * Math.PI * 2 + rand() * 0.25
    const r = 130 + rand() * 360
    return {
      kind: i < 13 ? i % PALETTES.length : PALETTES.length + (i % TINTS.length),
      x: Math.cos(angle) * r * 1.15,
      z: Math.sin(angle) * r * 0.85,
      y: 45 + rand() * 110,
      size: 14 + rand() * 16, // height in metres
      spin: rand() * Math.PI * 2,
      phase: rand() * Math.PI * 2,
    }
  })
})()

function BalloonGroup({ parts, items }) {
  const refs = useRef([])
  const dummy = useMemo(() => new THREE.Object3D(), [])
  const write = (t) => {
    items.forEach((b, i) => {
      dummy.position.set(b.x + Math.sin(t * 0.07 + b.phase) * 8, b.y + Math.sin(t * 0.35 + b.phase) * 2.5, b.z + Math.cos(t * 0.06 + b.phase) * 8)
      dummy.rotation.set(0, b.spin + t * 0.03, Math.sin(t * 0.5 + b.phase) * 0.02)
      dummy.scale.setScalar(b.size)
      dummy.updateMatrix()
      refs.current.forEach((m) => m && m.setMatrixAt(i, dummy.matrix))
    })
    refs.current.forEach((m) => m && (m.instanceMatrix.needsUpdate = true))
  }
  useLayoutEffect(() => {
    write(0)
    refs.current.forEach((m) => m && m.computeBoundingSphere())
  })
  useFrame(({ clock }) => write(clock.elapsedTime))
  return parts.map((p, i) => (
    <instancedMesh
      key={i}
      ref={(el) => (refs.current[i] = el)}
      args={[p.geometry, p.material, items.length]}
      frustumCulled={false}
    />
  ))
}

export default function Balloons() {
  const kinds = useBalloonKinds()
  const groups = useMemo(() => kinds.map((_, k) => LAYOUT.filter((b) => b.kind === k)), [kinds])
  return kinds.map((parts, k) => (groups[k].length ? <BalloonGroup key={k} parts={parts} items={groups[k]} /> : null))
}
