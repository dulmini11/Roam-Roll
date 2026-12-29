import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { useTexture } from '@react-three/drei'
import Instanced from '../world/Instanced'
import { strip } from '../island/Circuit'
import { groundMaterial } from '../shared/groundTexture'
import { CANAL, EDGE, GROUND, PATH, PROMENADE, WATER, city, overCanal, samples as s, shore } from './layout'

const N = s.n
const KERB = 13 // where the pavement starts
const at = (v) => () => v
const PICTURES = ['/models/town/asphalt.jpg', '/models/town/pavement.jpg', '/models/town/grass.jpg', '/textures/miami/water.webp', '/textures/miami/sand.webp', '/textures/miami/promenade.webp']
useTexture.preload(PICTURES)

const paint = (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })

function flat(points, y) {
  const g = new THREE.ShapeGeometry(new THREE.Shape(points.map(([x, z]) => new THREE.Vector2(x, -z))))
  return g.rotateX(-Math.PI / 2).translate(0, y, 0)
}

// a ribbon along the shore between two distances from it, each edge at its own height
function shoreRibbon(z0, z1, a, ya, b, yb) {
  const pos = []
  const uv = []
  for (let z = z0; z < z1; z += 10) {
    const e = Math.min(z1, z + 10)
    const p = [shore(z) + a, ya, z]
    const q = [shore(z) + b, yb, z]
    const r = [shore(e) + a, ya, e]
    const t = [shore(e) + b, yb, e]
    pos.push(...p, ...r, ...q, ...q, ...r, ...t)
    const w = (b - a) / 16
    uv.push(z / 16, 0, e / 16, 0, z / 16, w, z / 16, w, e / 16, 0, e / 16, w)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.computeVertexNormals()
  return g
}

function canalWalls() {
  // quay walls: both sides of the canal, and round the west, north and south of the city
  const pos = []
  const face = (x0, z0, x1, z1) => pos.push(x0, WATER - 2, z0, x1, WATER - 2, z1, x1, GROUND, z1, x0, WATER - 2, z0, x1, GROUND, z1, x0, GROUND, z0)
  const { z0, z1 } = CANAL
  face(EDGE.west, z0, shore(z0), z0)
  face(shore(z1), z1, EDGE.west, z1)
  face(EDGE.west, EDGE.north, EDGE.west, z0)
  face(EDGE.west, z1, EDGE.west, EDGE.south)
  face(shore(EDGE.north), EDGE.north, EDGE.west, EDGE.north)
  face(EDGE.west, EDGE.south, shore(EDGE.south), EDGE.south)
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.computeVertexNormals()
  return g
}

/** The two bridges: pylons with cables, a deck edge and railings. One entry per crossing of the canal */
function bridges() {
  const out = []
  let run = null
  for (let i = 0; i < N; i++) {
    const on = overCanal(s.pts[i].z, 6)
    if (on) (run ??= []).push(i)
    if (!on && run) out.push(run), (run = null)
  }
  return out.map((run) => {
    const mid = run[Math.floor(run.length / 2)]
    const p = s.pts[mid]
    const v = s.sides[mid]
    return { x: p.x, y: p.y, z: p.z, rot: Math.atan2(-v.y, v.x) }
  })
}

function Bridges() {
  const { list, bars, cables, unit, thin, white } = useMemo(() => {
    const list = bridges()
    const bars = []
    const cables = []
    for (const b of list) {
      const c = Math.cos(b.rot)
      const sn = Math.sin(b.rot)
      // across = along the pylon's beam, along = the road's direction
      const place = (across, y, along) => [b.x + across * c + along * sn, b.y + y, b.z - across * sn + along * c]
      for (const side of [-1, 1]) {
        bars.push({ p: place(side * 20.6, 12, 0), s: [2, 48, 2.6], rot: b.rot })
        bars.push({ p: place(side * 20.6, 36.8, 0), s: [2.8, 1.6, 3.4], rot: b.rot })
        for (const dir of [-1, 1])
          for (let k = 1; k <= 7; k++) {
            const a = new THREE.Vector3(...place(side * 20.6, 34 - (7 - k) * 1.7, 0))
            const e = new THREE.Vector3(...place(side * 20.2, 0.6, dir * k * 7.4))
            cables.push({ a, e })
          }
      }
      bars.push({ p: place(0, 31, 0), s: [40, 2, 1.8], rot: b.rot })
      bars.push({ p: place(0, 24, 0), s: [40, 1.2, 1.4], rot: b.rot })
    }
    return {
      list, bars, cables,
      unit: new THREE.BoxGeometry(1, 1, 1),
      thin: new THREE.CylinderGeometry(0.13, 0.13, 1, 5),
      white: new THREE.MeshStandardMaterial({ color: '#f7f5ef', roughness: 0.5 }),
    }
  }, [])
  const place = useMemo(
    () => ({
      bar: (b, d) => {
        d.position.set(...b.p)
        d.rotation.y = b.rot
        d.scale.set(...b.s)
      },
      cable: (c, d) => {
        d.position.copy(c.a).add(c.e).multiplyScalar(0.5)
        d.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), c.a.clone().sub(c.e).normalize())
        d.scale.y = c.a.distanceTo(c.e)
      },
    }),
    []
  )
  return list.length ? (
    <>
      <Instanced items={bars} geometry={unit} material={white} place={place.bar} />
      <Instanced items={cables} geometry={thin} material={white} place={place.cable} />
    </>
  ) : null
}

/** The race road with its pavements, side streets, ground, beach and sea */
export default function Streets() {
  const [asphalt, paving, lawn, water, sand, tiles] = useTexture(PICTURES)
  const sea = useRef(null)

  const m = useMemo(() => {
    for (const t of [water, sand, tiles]) {
      t.wrapS = t.wrapT = THREE.RepeatWrapping
      t.colorSpace = THREE.SRGBColorSpace
      t.anisotropy = 8
      t.needsUpdate = true
    }
    water.repeat.set(260, 260)
    sea.current = water
    const ground = groundMaterial(paving, { size: 7 })
    ground.color.setRGB(1.5, 1.5, 1.5)
    ground.polygonOffset = true
    ground.polygonOffsetFactor = 2
    ground.polygonOffsetUnits = 6
    const path = groundMaterial(paving, { size: 5 })
    path.color.setRGB(1.95, 1.9, 1.82)
    const road = groundMaterial(asphalt, { size: 9 })
    road.color.setScalar(1.15)
    const grass = groundMaterial(lawn, { size: 10, color: '#eaffc4' })
    const beach = groundMaterial(sand, { size: 13 })
    beach.color.setScalar(1.12)
    return {
      ground, path, road, grass, beach,
      sea: new THREE.MeshStandardMaterial({ map: water, color: '#58b4cf', roughness: 0.32 }),
      shallow: new THREE.MeshStandardMaterial({ color: '#7fe3dc', transparent: true, opacity: 0.55, roughness: 0.3, depthWrite: false }),
      foam: new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.6, depthWrite: false }),
      tiles: new THREE.MeshStandardMaterial({ map: tiles, color: '#fff8ee', roughness: 0.85 }),
      stone: new THREE.MeshStandardMaterial({ color: '#dcd3c2', roughness: 0.9, side: THREE.DoubleSide }),
      kerb: new THREE.MeshStandardMaterial({ color: '#cfc9bd', roughness: 0.9, side: THREE.DoubleSide }),
      yellow: paint('#e2a92b'),
      white: paint('#f0eee6'),
    }
  }, [asphalt, paving, lawn, water, sand, tiles])

  const g = useMemo(() => {
    const { streets } = city()
    // where a side street joins, the pavement gives way to asphalt
    const gap = { 1: new Set(), [-1]: new Set() }
    for (const r of streets) for (let k = -2; k <= 1; k++) gap[r.side].add((r.i + k + N) % N)
    const dashed = (i) => i % 4 < 2
    const calm = (i) => i > 3 && i < N - 4 // no paint under the start line
    const line = (off, w, lift, only) => strip(s, { from: at(off - w / 2), to: at(off + w / 2), lift, only })
    const pathTop = 0.15
    const y = (h) => (i) => s.pts[i].y + h
    const over = (i) => overCanal(s.pts[i].z, 4)
    const upright = (off, low, high, only) => strip(s, { from: at(off), to: at(off + 0.02), yFrom: low, yTo: high, only })
    const land = (z0, z1) => {
      const edge = []
      for (let z = z0; z < z1; z += 20) edge.push([shore(z), z])
      edge.push([shore(z1), z1])
      return flat([[EDGE.west, z0], ...edge, [EDGE.west, z1]].reverse(), GROUND)
    }
    const both = (fn) => [[EDGE.north, CANAL.z0], [CANAL.z1, EDGE.south]].map(([a, b]) => fn(a, b))
    return {
      road: strip(s, { from: at(-KERB), to: at(KERB), lift: 0.02 }),
      yellow: [line(-0.28, 0.2, 0.05, calm), line(0.28, 0.2, 0.05, calm)],
      white: [
        ...[-10.7, 10.7].map((o) => line(o, 0.18, 0.05, calm)),
        ...[-7.4, -3.8, 3.8, 7.4].map((o) => line(o, 0.18, 0.05, (i) => calm(i) && dashed(i))),
      ],
      path: [1, -1].map((side) => strip(s, { from: at(side > 0 ? KERB : -PATH), to: at(side > 0 ? PATH : -KERB), lift: pathTop, only: (i) => !gap[side].has(i) })),
      mouth: [1, -1].map((side) => strip(s, { from: at(side > 0 ? KERB : -PATH), to: at(side > 0 ? PATH : -KERB), lift: 0.02, only: (i) => gap[side].has(i) })),
      kerb: [1, -1].flatMap((side) => [
        upright(side * KERB, y(-0.1), y(pathTop + 0.02), (i) => !gap[side].has(i)),
        // the far edge drops to the ground, or to the side of a bridge's deck
        upright(side * PATH, (i) => (over(i) ? s.pts[i].y - 2 : GROUND - 0.2), y(pathTop), (i) => !gap[side].has(i)),
        // bridge railings
        upright(side * (PATH - 0.2), y(pathTop), y(1.35), over),
        upright(side * (PATH - 0.5), y(pathTop), y(1.35), over),
        strip(s, { from: at(Math.min(side * (PATH - 0.5), side * (PATH - 0.2))), to: at(Math.max(side * (PATH - 0.5), side * (PATH - 0.2))), lift: 1.35, only: over }),
      ]),
      ground: both(land),
      promenade: both((a, b) => shoreRibbon(a, b, -PROMENADE, GROUND + 0.12, -0.6, GROUND + 0.12)),
      lawn: both((a, b) => shoreRibbon(a, b, -52, GROUND + 0.05, -PROMENADE, GROUND + 0.05)),
      seaWall: both((a, b) => [shoreRibbon(a, b, -0.6, GROUND + 0.12, -0.59, 0.55), shoreRibbon(a, b, -0.6, 0.55, 0, 0.55), shoreRibbon(a, b, 0, 0.55, 0.05, -2)]).flat(),
      beach: both((a, b) => shoreRibbon(a, b, 0, -1.2, 58, -7.4)),
      shallow: [shoreRibbon(EDGE.north, EDGE.south, 34, WATER + 0.05, 130, WATER + 0.05)], // straight across the canal's mouth
      foam: both((a, b) => shoreRibbon(a, b, 35, WATER + 0.12, 40, WATER + 0.12)),
      quay: canalWalls(),
      box: new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    }
  }, [])

  const { streets, parks } = city()
  const marks = useMemo(() => {
    // broken lines down the side streets, and zebra crossings over the race road beside every third one
    const dashes = streets.flatMap((r) =>
      Array.from({ length: Math.floor(r.d / 9) }, (_, k) => {
        const v = r.d / 2 - 8 - k * 9
        return { x: r.x + v * Math.sin(r.rot), y: GROUND + 0.14, z: r.z + v * Math.cos(r.rot), rot: r.rot, s: [0.2, 1, 3.4] }
      })
    )
    const zebra = streets.filter((_, k) => k % 3 === 0).flatMap((r) => {
      const i = (r.i + 4) % N
      const p = s.pts[i]
      const v = s.sides[i]
      return Array.from({ length: 17 }, (_, k) => {
        const o = -9.6 + k * 1.2
        return { x: p.x + v.x * o, y: p.y + 0.06, z: p.z + v.y * o, rot: Math.atan2(-v.y, v.x), s: [0.6, 1, 4] }
      })
    })
    return [...dashes, ...zebra]
  }, [streets])
  const placeLot = useMemo(
    () => ({
      street: (r, d) => {
        d.position.set(r.x, GROUND + 0.1, r.z)
        d.rotation.y = r.rot
        d.scale.set(r.w - 1, 1, r.d + 1)
      },
      park: (r, d) => {
        d.position.set(r.x, GROUND + 0.12, r.z)
        d.rotation.y = r.rot
        d.scale.set(r.w, 1, r.d)
      },
      mark: (r, d) => {
        d.position.set(r.x, r.y, r.z)
        d.rotation.y = r.rot
        d.scale.set(...r.s)
      },
    }),
    []
  )

  // slow swell, and foam that comes and goes
  useFrame(({ clock }, dt) => {
    const t = sea.current
    if (!t) return
    t.offset.x = (t.offset.x + dt * 0.02) % 1
    t.offset.y = (t.offset.y + dt * 0.012) % 1
    m.foam.opacity = 0.45 + Math.sin(clock.elapsedTime * 1.1) * 0.2
  })

  const all = (list, material, shadow = false) => list.map((geometry, i) => <mesh key={i} geometry={geometry} material={material} receiveShadow castShadow={shadow} />)
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} position={[0, WATER, 0]} material={m.sea} receiveShadow>
        <planeGeometry args={[12000, 12000]} />
      </mesh>
      {all(g.ground, m.ground)}
      {all(g.lawn, m.grass)}
      {all(g.promenade, m.tiles)}
      {all(g.seaWall, m.stone)}
      {all(g.beach, m.beach)}
      {all(g.shallow, m.shallow)}
      {all(g.foam, m.foam)}
      <mesh geometry={g.quay} material={m.stone} />
      <mesh geometry={g.road} material={m.road} receiveShadow />
      {all(g.mouth, m.road)}
      {all(g.path, m.path)}
      {all(g.kerb, m.kerb)}
      {all(g.yellow, m.yellow)}
      {all(g.white, m.white)}
      <Instanced items={streets} geometry={g.box} material={m.road} place={placeLot.street} castShadow={false} />
      <Instanced items={parks} geometry={g.box} material={m.grass} place={placeLot.park} castShadow={false} />
      <Instanced items={marks} geometry={g.box} material={m.white} place={placeLot.mark} castShadow={false} />
      <Bridges />
    </group>
  )
}

