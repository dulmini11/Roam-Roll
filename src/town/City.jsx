import { useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useGLTF, useTexture } from '@react-three/drei'
import InstancedParts from '../shared/InstancedParts'
import { bakeParts, meshesUnder } from '../shared/kit'
import { groundMaterial } from '../shared/groundTexture'
import { seededRandom } from '../world/track'
import { buildings, parks, streetSpots, KIT, TOWN, BLOCK, STREET, GROUNDS } from './layout'

function useInstances(ref, items, place) {
  useLayoutEffect(() => {
    const d = new THREE.Object3D()
    const c = new THREE.Color()
    items.forEach((it, i) => {
      d.position.set(0, 0, 0)
      d.rotation.set(0, 0, 0)
      d.scale.set(1, 1, 1)
      const color = place(it, d)
      d.updateMatrix()
      ref.current.setMatrixAt(i, d.matrix)
      if (color) ref.current.setColorAt(i, c.set(color))
    })
    ref.current.instanceMatrix.needsUpdate = true
    if (ref.current.instanceColor) ref.current.instanceColor.needsUpdate = true
    ref.current.computeBoundingSphere()
  }, [ref, items, place])
}

// gentle tints so copies of the same building don't look identical
const TINTS = ['#ffffff', '#fff0e0', '#eaf1fb', '#f4efe2', '#e9e4de', '#fbe9e4']

/** One kind from the building set, drawn once per copy */
function Kind({ scene, kind, items }) {
  const parts = useMemo(
    () => bakeParts(meshesUnder(scene.getObjectByName(kind)), scene, { mergeByTexture: true }),
    [scene, kind]
  )
  const placed = useMemo(
    () => items.map((b) => ({ x: b.x, z: b.z, rot: b.rot, scale: [b.sx, b.sy, b.sz], color: TINTS[Math.floor(b.r * TINTS.length)] })),
    [items]
  )
  return <InstancedParts parts={parts} items={placed} />
}

/*
 * Photo-textured buildings taken from "asphalt 7 miami" by amogusstrikesback2 on Sketchfab, CC BY 4.0
 * https://sketchfab.com/3d-models/asphalt-7-miami-9d445af719fb4817a5ed36b410f558e4
 * Changed for this game: single buildings cut out, open backs and roofs closed.
 */
const BUILDINGS = '/models/town/buildings.glb'
useGLTF.preload(BUILDINGS)

function Buildings({ all }) {
  const { scene } = useGLTF(BUILDINGS)
  useMemo(() => {
    scene.traverse((o) => {
      if (o.isMesh && o.material.map) o.material.map.anisotropy = 8
    })
  }, [scene])
  return Object.keys(KIT).map((kind) => {
    const items = all.filter((b) => b.kind === kind)
    return items.length ? <Kind key={kind} scene={scene} kind={kind} items={items} /> : null
  })
}

// air-con units and water tanks on flat roofs
function RooftopUnits({ items }) {
  const ref = useRef()
  const geo = useMemo(() => new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), [])
  useInstances(ref, items, (u, d) => {
    d.position.set(u.x, u.y, u.z)
    d.scale.set(u.w, u.h, u.d)
  })
  return (
    <instancedMesh ref={ref} args={[geo, undefined, items.length]} castShadow>
      <meshStandardMaterial color="#9aa0a8" roughness={0.7} />
    </instancedMesh>
  )
}

// street grid (asphalt) on top of the pavement, with white centre dashes
function Streets() {
  const asphalt = useTexture('/models/town/asphalt.jpg')
  const road = useMemo(() => groundMaterial(asphalt, { size: 9 }), [asphalt])
  const kerbRef = useRef()
  const zebraRef = useRef()
  const ref = useRef()
  const dashRef = useRef()
  const { strips, dashes, zebra } = useMemo(() => {
    const strips = []
    const dashes = []
    const W = TOWN.x1 - TOWN.x0
    const D = TOWN.z1 - TOWN.z0
    for (let x = TOWN.x0; x <= TOWN.x1; x += BLOCK) {
      strips.push({ x, z: 0, w: STREET, d: D + STREET })
      for (let z = TOWN.z0; z < TOWN.z1; z += 6) dashes.push({ x, z, rot: 0 })
    }
    for (let z = TOWN.z0; z <= TOWN.z1; z += BLOCK) {
      strips.push({ x: 0, z, w: W + STREET, d: STREET })
      for (let x = TOWN.x0; x < TOWN.x1; x += 6) dashes.push({ x, z, rot: Math.PI / 2 })
    }
    // zebra crossings on all four sides of every junction
    const zebra = []
    for (let x = TOWN.x0; x <= TOWN.x1; x += BLOCK)
      for (let z = TOWN.z0; z <= TOWN.z1; z += BLOCK)
        for (const s of [-1, 1])
          for (let k = -4.4; k <= 4.5; k += 1.1) {
            zebra.push({ x: x + k, z: z + s * (STREET / 2 + 2.2), rot: 0 })
            zebra.push({ x: x + s * (STREET / 2 + 2.2), z: z + k, rot: Math.PI / 2 })
          }
    // keep the paint off the speedway grounds, and the dashes off the junctions
    const outside = (t) => (t.x / GROUNDS.rx) ** 2 + (t.z / GROUNDS.rz) ** 2 > 1.03
    const toJunction = (v, v0) => Math.abs(((v - v0 + BLOCK / 2) % BLOCK) - BLOCK / 2)
    const clear = (t) => (t.rot ? toJunction(t.x, TOWN.x0) : toJunction(t.z, TOWN.z0)) > STREET / 2 + 5
    return { strips, zebra: zebra.filter(outside), dashes: dashes.filter((t) => outside(t) && clear(t)) }
  }, [])
  const geo = useMemo(() => new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), [])
  useInstances(ref, strips, (s, d) => {
    d.position.set(s.x, 0, s.z)
    d.scale.set(s.w, 1, s.d)
  })
  // a pale kerb stone just showing along both edges of every street
  useInstances(kerbRef, strips, (s, d) => {
    d.position.set(s.x, -0.03, s.z)
    d.scale.set(s.w + 0.7, 1, s.d + 0.7)
  })
  useInstances(zebraRef, zebra, (t, d) => {
    d.position.set(t.x, 0.05, t.z)
    d.rotation.y = t.rot
    d.scale.set(0.55, 1, 2.6)
  })
  useInstances(dashRef, dashes, (t, d) => {
    d.position.set(t.x, 0.05, t.z)
    d.rotation.y = t.rot
    d.scale.set(0.25, 1, 2.6)
  })
  return (
    <>
      <instancedMesh ref={kerbRef} args={[geo, undefined, strips.length]} receiveShadow>
        <meshStandardMaterial color="#d6d2c8" roughness={0.95} />
      </instancedMesh>
      <instancedMesh ref={ref} args={[geo, road, strips.length]} receiveShadow />
      <instancedMesh ref={zebraRef} args={[geo, undefined, zebra.length]} receiveShadow>
        <meshStandardMaterial color="#e4e2dc" roughness={0.9} />
      </instancedMesh>
      <instancedMesh ref={dashRef} args={[geo, undefined, dashes.length]}>
        <meshStandardMaterial color="#dedcd4" roughness={0.9} />
      </instancedMesh>
    </>
  )
}

function StreetLamps({ items }) {
  const pole = useRef()
  const bulb = useRef()
  const poleGeo = useMemo(() => new THREE.CylinderGeometry(0.1, 0.14, 5.5, 6).translate(0, 2.75, 0), [])
  const bulbGeo = useMemo(() => new THREE.SphereGeometry(0.32, 8, 6).translate(0, 5.6, 0), [])
  const place = useMemo(() => (l, d) => d.position.set(l.x, 0, l.z), [])
  useInstances(pole, items, place)
  useInstances(bulb, items, place)
  return (
    <>
      <instancedMesh ref={pole} args={[poleGeo, undefined, items.length]} castShadow>
        <meshStandardMaterial color="#2f2a36" />
      </instancedMesh>
      <instancedMesh ref={bulb} args={[bulbGeo, undefined, items.length]}>
        <meshStandardMaterial color="#fff6d5" emissive="#ffe08a" emissiveIntensity={1.4} toneMapped={false} />
      </instancedMesh>
    </>
  )
}

/** The whole town around the speedway */
export default function City() {
  const paving = useTexture('/models/town/pavement.jpg')
  const pavement = useMemo(() => {
    const m = groundMaterial(paving, { size: 6 })
    m.color.setRGB(1.75, 1.75, 1.8) // the photo is dark: lift it to sunlit stone
    return m
  }, [paving])
  const turf = useTexture('/models/town/grass.jpg')
  const grass = useMemo(() => groundMaterial(turf, { size: 11, color: '#f4ffd2' }), [turf])
  const lawns = useMemo(parks, [])
  const { all, units, lamps } = useMemo(() => {
    const all = buildings()
    const rand = seededRandom(12)
    const units = []
    for (const b of all) {
      const k = KIT[b.kind]
      if (k.crown) continue // these have their own roof shape
      const w = k.w * b.sx - 3
      const d = k.d * b.sz - 3
      const n = 1 + Math.floor(rand() * 3)
      for (let i = 0; i < n; i++) {
        const s = 1.2 + rand() * 1.8
        units.push({ x: b.x + (rand() - 0.5) * (w - s), z: b.z + (rand() - 0.5) * (d - s), y: k.roof * b.sy, w: s, d: s, h: 0.8 + rand() * 1.3 })
      }
    }
    return { all, units, lamps: streetSpots().lamps }
  }, [])

  return (
    <group>
      {/* pavement under the whole town */}
      <mesh rotation-x={-Math.PI / 2} position-y={-0.09} material={pavement} receiveShadow>
        <planeGeometry args={[TOWN.x1 - TOWN.x0 + 200, TOWN.z1 - TOWN.z0 + 200]} />
      </mesh>
      {lawns.map((p, i) => (
        <mesh key={i} position={[p.x, -0.05, p.z]} rotation-x={-Math.PI / 2} material={grass} receiveShadow>
          <planeGeometry args={[BLOCK - STREET - 6, BLOCK - STREET - 6]} />
        </mesh>
      ))}
      <Streets />
      <Buildings all={all} />
      <RooftopUnits items={units} />
      <StreetLamps items={lamps} />
    </group>
  )
}
