import { useMemo } from 'react'
import * as THREE from 'three'
import { useTexture } from '@react-three/drei'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { CulledParts } from '../shared/InstancedParts'
import { softLeaves } from '../shared/softLeaves'
import { seededRandom } from '../world/track'

/*
 * Coconut palms made for this game: a leaning ringed trunk, a crown of arching leaves and a few coconuts.
 * Everything shares one drawn picture: the left half is a leaf, the right half is bark.
 */
const URL = '/textures/island/palm.webp'
useTexture.preload(URL)

function geometryOf(rows, wide, normals) {
  // rows of points, joined into strips
  const g = new THREE.BufferGeometry()
  const index = []
  for (let r = 0; r < rows.length - 1; r++)
    for (let c = 0; c < wide - 1; c++) {
      const a = r * wide + c
      index.push(a, a + 1, a + wide + 1, a, a + wide + 1, a + wide)
    }
  g.setAttribute('position', new THREE.Float32BufferAttribute(rows.flat().flatMap((p) => p.at), 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(rows.flat().flatMap((p) => p.uv), 2))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(rows.flat().flatMap(normals), 3))
  g.setIndex(index)
  return g
}

function palmGeometry(height, leaf, leaves, lean, seed) {
  const rand = seededRandom(seed)
  const parts = []
  // trunk: swollen foot, thin neck, bending more towards the bottom
  const at = (t) => [lean * (1 - (1 - t) ** 2), t * height, lean * 0.35 * t * t]
  const trunk = []
  for (let r = 0; r <= 5; r++) {
    const t = r / 5
    const [x, y, z] = at(t)
    const radius = 0.2 + 0.1 * (1 - t) + 0.24 * (1 - t) ** 6
    trunk.push(
      Array.from({ length: 7 }, (_, k) => {
        const a = -(k / 6) * Math.PI * 2
        return { at: [x + Math.cos(a) * radius, y, z + Math.sin(a) * radius], uv: [0.53 + (k / 6) * 0.45, t], n: [Math.cos(a), 0.1, Math.sin(a)] }
      })
    )
  }
  parts.push(geometryOf(trunk, 7, (p) => p.n))
  const [tx, ty, tz] = at(1)
  // leaves: old ones low and hanging, young ones standing up in the middle
  for (let i = 0; i < leaves; i++) {
    const young = i / leaves
    const a = i * 2.4 + rand() * 0.4
    const rise = -0.15 + young * 1.15
    const droop = 0.95 - young * 0.35
    const len = leaf * (0.88 + rand() * 0.24) * (1 - young * 0.22)
    const c = Math.cos(a)
    const s = Math.sin(a)
    const rows = []
    let out = 0.08
    let up = 0
    for (let r = 0; r <= 4; r++) {
      const t = r / 4
      const angle = rise + 0.35 - droop * 1.7 * t * t
      if (r) {
        out += Math.cos(angle) * (len / 4)
        up += Math.sin(angle) * (len / 4)
      }
      const w = leaf * 0.24
      // three points across: the edges hang below the middle rib
      rows.push([-1, 0, 1].map((k) => ({ at: [tx + c * out - s * k * w, ty + up - Math.abs(k) * w * 0.42, tz + s * out + c * k * w], uv: [0.25 + k * 0.235, 0.012 + t * 0.95] })))
    }
    parts.push(geometryOf(rows, 3, () => [c * 0.4, 0.88, s * 0.4]))
  }
  // coconuts, coloured by a plain bit of bark
  for (let i = 0; i < 4; i++) {
    const a = i * 1.7 + 0.5
    const nut = new THREE.IcosahedronGeometry(0.2, 0).translate(tx + Math.cos(a) * 0.32, ty - 0.22, tz + Math.sin(a) * 0.32)
    const uv = nut.attributes.uv
    for (let k = 0; k < uv.count; k++) uv.setXY(k, 0.9, 0.503)
    nut.setIndex([...Array(uv.count).keys()])
    parts.push(nut)
  }
  return mergeGeometries(parts, false)
}

const tallRoom = (it) => it.scale * 13
const shortRoom = (it) => it.scale * 7

/** spots: { x, z, rot, scale, tall } */
export default function Palms({ spots }) {
  const map = useTexture(URL)
  const [tall, short] = useMemo(() => {
    map.colorSpace = THREE.SRGBColorSpace
    map.anisotropy = 8
    map.needsUpdate = true
    const material = softLeaves(new THREE.MeshStandardMaterial({ map, alphaTest: 0.35, side: THREE.DoubleSide, roughness: 0.9 }))
    return [palmGeometry(11.5, 4.9, 15, 1.7, 5), palmGeometry(5.2, 3.6, 12, 0.6, 8)].map((geometry) => [{ geometry, material }])
  }, [map])
  const [a, b] = useMemo(() => [spots.filter((s) => s.tall), spots.filter((s) => !s.tall)], [spots])
  return (
    <>
      <CulledParts parts={tall} items={a} radius={tallRoom} receiveShadow={false} />
      <CulledParts parts={short} items={b} radius={shortRoom} receiveShadow={false} />
    </>
  )
}
