import { useMemo } from 'react'
import * as THREE from 'three'
import { useTexture } from '@react-three/drei'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import Instanced from '../world/Instanced'
import Palms from '../island/Palms'
import { GlbTrees } from '../island/GlbNature'
import { useCars } from '../island/models'
import { CulledParts } from '../shared/InstancedParts'
import { seededRandom } from '../world/track'
import { CANAL, EDGE, WATER, greenery, overCanal, parkedCars, samples as s, shore } from './layout'

const colored = (g, color) => {
  const out = g.index ? g.toNonIndexed() : g
  out.deleteAttribute('uv')
  const c = new THREE.Color(color)
  out.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: out.attributes.position.count }, () => [c.r, c.g, c.b]).flat(), 3))
  return out
}
const box = (w, h, d, x, y, z, color) => colored(new THREE.BoxGeometry(w, h, d).translate(x, y, z), color)
const byColor = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 })

const place = (it, d) => {
  d.position.set(it.x, it.y, it.z)
  d.rotation.y = it.rot
  if (it.s) d.scale.setScalar(it.s)
}

// a tall lamp with a curved arm over the road (road = +Z)
function lamp() {
  return mergeGeometries([
    colored(new THREE.CylinderGeometry(0.09, 0.15, 9, 7).translate(0, 4.5, 0), '#e8e6e0'),
    box(0.12, 0.12, 2.6, 0, 9, 1.2, '#e8e6e0'),
    box(0.4, 0.14, 1.1, 0, 8.94, 2.7, '#fffbe8'),
  ])
}

function umbrella(color) {
  const parts = [colored(new THREE.CylinderGeometry(0.04, 0.04, 2.4, 5).translate(0, 1.2, 0), '#ffffff'), colored(new THREE.ConeGeometry(1.7, 0.7, 8).translate(0, 2.5, 0), color)]
  for (const x of [-1.1, 1.1]) parts.push(box(0.75, 0.3, 1.9, x, 0.25, 0.3, '#fdf7e8'), box(0.75, 0.6, 0.15, x, 0.6, -0.7, color))
  return mergeGeometries(parts)
}

// a lifeguard hut on legs, facing the sea (+Z)
function hut(wall, trim) {
  const parts = [box(4.4, 0.25, 5.6, 0, 1.8, 0.4, '#f6efe0'), box(3.2, 2.5, 3, 0, 3.1, -0.6, wall), box(4.2, 0.3, 4.6, 0, 4.5, -0.1, trim), box(1.6, 0.9, 0.1, 0, 3.4, 0.92, '#35505e'), box(3.4, 0.3, 3.2, 0, 2.6, -0.6, trim)]
  for (const x of [-1.8, 1.8]) for (const z of [-2, 2.8]) parts.push(box(0.22, 3.6, 0.22, x, 0, z, '#e9dcc2'))
  parts.push(box(1.2, 0.15, 3.6, 0, 1, 4.6, '#f6efe0').rotateX(0))
  return mergeGeometries(parts)
}

function sailboat(sail) {
  const tri = (pts) => {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute([...pts, ...pts.slice(0, 3), ...pts.slice(6, 9), ...pts.slice(3, 6)], 3))
    g.computeVertexNormals()
    return colored(g, sail)
  }
  const hull = new THREE.CylinderGeometry(1.7, 1, 1.6, 8).scale(1, 1, 3.2).translate(0, 0.5, 0)
  return mergeGeometries([colored(hull, '#ffffff'), box(0.16, 13, 0.16, 0, 7, 0.6, '#d8d2c4'), tri([0, 1.8, 0.4, 0, 1.8, -4.6, 0, 13, 0.4]), tri([0, 1.8, 0.9, 0, 11, 0.9, 0, 1.8, 5])])
}

const FEW = ['#ff6f61', '#2bb3a8', '#ffc145', '#4d8fd6', '#f49ac1']

/** Umbrellas, lifeguard huts and boats, by the sea */
function Seaside() {
  const groups = useMemo(() => {
    const rand = seededRandom(5)
    const sun = FEW.map(() => [])
    const huts = [[], [], []]
    const boats = [[], []]
    const sand = (off) => -1.2 - (off / 58) * 6.2 // height of the beach this far from the wall
    for (let z = EDGE.north + 30; z < EDGE.south - 30; z += 7) {
      if (overCanal(z, 16) || rand() < 0.35) continue
      const off = 7 + rand() * 17
      sun[Math.floor(rand() * FEW.length)].push({ x: shore(z) + off, y: sand(off) - 0.05, z: z + rand() * 4, rot: Math.PI / 2 + (rand() - 0.5) * 0.5 })
    }
    let k = 0
    for (let z = EDGE.north + 120; z < EDGE.south - 60; z += 210) if (!overCanal(z, 30)) huts[k++ % 3].push({ x: shore(z) + 24, y: sand(24), z, rot: Math.PI / 2 })
    for (let i = 0; i < 26; i++) boats[i % 2].push({ x: 420 + rand() * 700, y: WATER, z: -1200 + rand() * 3000, rot: rand() * 6.28, s: 1.3 + rand() * 1.3 })
    for (const x of [-250, 60]) boats[0].push({ x, y: WATER, z: (CANAL.z0 + CANAL.z1) / 2 + 12, rot: 1.4, s: 1 })
    return [
      ...sun.map((items, i) => ({ items, geometry: umbrella(FEW[i]) })),
      ...huts.map((items, i) => ({ items, geometry: hut(['#ffd166', '#8fdcd4', '#ffb3a7'][i], ['#ff6f61', '#ffffff', '#3aa6a0'][i]) })),
      ...boats.map((items, i) => ({ items, geometry: sailboat(['#ffffff', '#ff8a6b'][i]) })),
    ].filter((g) => g.items.length)
  }, [])
  return groups.map((g, i) => <Instanced key={i} items={g.items} geometry={g.geometry} material={byColor} place={place} />)
}

// arrow boards on the outside of the tighter bends, just behind the fence
function chevrons() {
  const c = document.createElement('canvas')
  c.width = 256
  c.height = 128
  const g = c.getContext('2d')
  g.fillStyle = '#12161f'
  g.fillRect(0, 0, 256, 128)
  g.strokeStyle = '#ffffff'
  g.lineWidth = 24
  g.lineJoin = 'miter'
  for (const x of [40, 126, 212]) {
    g.strokeStyle = x === 126 ? '#ff4b4b' : '#ffffff'
    g.beginPath()
    g.moveTo(x - 26, 18)
    g.lineTo(x + 20, 64)
    g.lineTo(x - 26, 110)
    g.stroke()
  }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

function BendSigns() {
  const { left, right, material, back, geo, mirrored, slab } = useMemo(() => {
    const left = []
    const right = []
    for (let i = 0; i < s.n; i += 2) {
      const bend = s.curv[i]
      if (Math.abs(bend) < 0.045) continue
      const side = bend > 0 ? -1 : 1 // the outside of the bend
      const p = s.pts[i]
      const v = s.sides[i]
      const it = { x: p.x + v.x * side * 13.6, y: p.y + 1.3, z: p.z + v.y * side * 13.6, rot: Math.atan2(-v.x * side, -v.y * side) }
      ;(side > 0 ? left : right).push(it)
    }
    const map = chevrons()
    const geo = new THREE.PlaneGeometry(5.6, 1.9).translate(0, 0, 0.12)
    const mirrored = geo.clone()
    const uv = mirrored.attributes.uv
    for (let k = 0; k < uv.count; k++) uv.setX(k, 1 - uv.getX(k))
    return {
      left, right, geo, mirrored,
      slab: new THREE.BoxGeometry(5.8, 2.1, 0.2),
      material: new THREE.MeshStandardMaterial({ map, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.35, roughness: 0.6 }),
      back: new THREE.MeshStandardMaterial({ color: '#2a2f3a', roughness: 0.7 }),
    }
  }, [])
  // boards on the left of the road point to the driver's right, and the other way round
  return (
    <>
      <Instanced items={[...left, ...right]} geometry={slab} material={back} place={place} />
      {left.length > 0 && <Instanced items={left} geometry={mirrored} material={material} place={place} castShadow={false} />}
      {right.length > 0 && <Instanced items={right} geometry={geo} material={material} place={place} castShadow={false} />}
    </>
  )
}

function ParkedCars() {
  const cars = useCars()
  const byKind = useMemo(() => {
    const all = parkedCars()
    const n = cars.family.length
    return cars.family.map((_, k) => all.filter((c) => Math.floor(c.r * n) === k))
  }, [cars])
  return cars.family.map((parts, k) => <CulledParts key={k} parts={parts} items={byKind[k]} farParts={cars.familyFar[k]} distance={38} radius={3} castShadow={false} />)
}

// tall flags on the lamp posts, read from both directions along the road
const FLAGS = [['#ff5a4f', '#ffffff'], ['#14a39a', '#ffffff'], ['#ffc233', '#1b1d2a']]
function flag([back, ink]) {
  const c = document.createElement('canvas')
  c.width = 128
  c.height = 384
  const g = c.getContext('2d')
  g.fillStyle = back
  g.fillRect(0, 0, 128, 384)
  g.fillStyle = ink
  g.fillRect(0, 12, 128, 7)
  g.fillRect(0, 365, 128, 7)
  g.translate(64, 192)
  g.rotate(-Math.PI / 2)
  g.font = '900 46px Unbounded, Arial Black, Arial, sans-serif'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillText('ROAM & ROLL', 0, 4, 320)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return new THREE.MeshStandardMaterial({ map: t, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0.25, roughness: 0.8 })
}

function LampFlags({ lamps }) {
  const { geometry, materials } = useMemo(() => {
    const side = (turn) => new THREE.PlaneGeometry(1.15, 3.4).rotateY(turn).translate(Math.sign(turn) * 0.02, 5.7, -0.78)
    return { geometry: mergeGeometries([side(Math.PI / 2), side(-Math.PI / 2)]), materials: FLAGS.map(flag) }
  }, [])

  return materials.map((material, k) => <Instanced key={k} items={lamps.filter((_, i) => i % 3 === k)} geometry={geometry} material={material} place={place} castShadow={false} />)
}

/** Palms, trees, hedges, lamps, bend signs and everything on the beach */
export default function Details() {
  const leaves = useTexture('/textures/miami/hedge.webp')
  const green = useMemo(greenery, [])
  const { lampGeo, hedgeGeo, hedge } = useMemo(() => {
    leaves.wrapS = leaves.wrapT = THREE.RepeatWrapping
    leaves.colorSpace = THREE.SRGBColorSpace
    leaves.anisotropy = 4
    leaves.needsUpdate = true
    // long and low, with a stone planter; the leaves repeat along its length
    const top = new THREE.BoxGeometry(6.4, 1.1, 1.5).translate(0, 0.95, 0)
    const pos = top.attributes.position
    const nor = top.attributes.normal
    for (let i = 0; i < pos.count; i++) top.attributes.uv.setXY(i, Math.abs(nor.getX(i)) > 0.5 ? pos.getZ(i) / 2 : pos.getX(i) / 2, Math.abs(nor.getY(i)) > 0.5 ? pos.getZ(i) / 2 : pos.getY(i) / 2)
    return { lampGeo: lamp(), hedgeGeo: [top, new THREE.BoxGeometry(6.7, 0.45, 1.8).translate(0, 0.2, 0)], hedge: new THREE.MeshStandardMaterial({ map: leaves, color: '#e6ffc8', roughness: 0.95 }) }
  }, [leaves])
  const stone = useMemo(() => new THREE.MeshStandardMaterial({ color: '#e5ddcd', roughness: 0.9 }), [])
  const along = useMemo(() => (it, d) => {
    d.position.set(it.x, it.y, it.z)
    d.rotation.y = it.rot
  }, [])
  return (
    <group>
      <Palms spots={green.palms} />
      <GlbTrees spots={green.trees} />
      <Instanced items={green.lamps} geometry={lampGeo} material={byColor} place={place} />
      <Instanced items={green.hedges} geometry={hedgeGeo[0]} material={hedge} place={along} />
      <Instanced items={green.hedges} geometry={hedgeGeo[1]} material={stone} place={along} />
      <LampFlags lamps={green.lamps} />
      <ParkedCars />
      <BendSigns />
      <Seaside />
    </group>
  )
}
