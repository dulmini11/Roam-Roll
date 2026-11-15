import { useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { seededRandom } from '../world/track'
import { buildings, streetSpots, TOWN, BLOCK, STREET, GROUNDS } from './layout'

const WALLS = ['#e8d5b7', '#c97b63', '#9fb4c7', '#f2e8cf', '#b8a1c9', '#d9a066', '#8fa98f', '#e3ddd3']
const ROOFS = ['#b5523b', '#8c3b2e', '#6b4a3a', '#3f5a73', '#7a3f5a']

/**
 * Facade texture: a 4x4 grid of window bays on a wall colour, some windows lit.
 * The shader below repeats it by the building's real size, so windows never stretch.
 */
function facadeTexture(wall, seed) {
  const S = 256
  const c = document.createElement('canvas')
  c.width = c.height = S
  const ctx = c.getContext('2d')
  ctx.fillStyle = wall
  ctx.fillRect(0, 0, S, S)
  const rand = seededRandom(seed)
  const bay = S / 4
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 4; j++) {
      const lit = rand() < 0.35
      ctx.fillStyle = lit ? '#ffe7a3' : '#2c3e57'
      ctx.fillRect(i * bay + bay * 0.22, j * bay + bay * 0.2, bay * 0.56, bay * 0.55)
      ctx.fillStyle = 'rgba(0,0,0,0.18)' // window sill shadow
      ctx.fillRect(i * bay + bay * 0.18, j * bay + bay * 0.75, bay * 0.64, bay * 0.06)
    }
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
}

// box material whose window grid repeats per 4 m bay and 3.2 m floor (roof stays plain wall colour)
function facadeMaterial(tex) {
  const m = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85 })
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      '#include <uv_vertex>',
      `#include <uv_vertex>
      #ifdef USE_INSTANCING
        float sx = length(instanceMatrix[0].xyz);
        float sy = length(instanceMatrix[1].xyz);
        float sz = length(instanceMatrix[2].xyz);
        float horiz = abs(normal.z) > 0.5 ? sx : sz;
        vMapUv = abs(normal.y) > 0.5 ? vec2(0.02, 0.02) : uv * vec2(horiz / 16.0, sy / 12.8);
      #endif`
    )
  }
  m.customProgramCacheKey = () => 'facade'
  return m
}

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

function BuildingStyle({ items, style }) {
  const ref = useRef()
  const material = useMemo(() => facadeMaterial(facadeTexture(WALLS[style], 30 + style)), [style])
  const geo = useMemo(() => new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), [])
  useInstances(ref, items, (b, d) => {
    d.position.set(b.x, 0, b.z)
    d.scale.set(b.w, b.h, b.d)
  })
  return <instancedMesh ref={ref} args={[geo, material, items.length]} castShadow receiveShadow />
}

function PitchedRoofs({ items }) {
  const ref = useRef()
  // square pyramid roof, scaled to each house's footprint
  const geo = useMemo(() => new THREE.ConeGeometry(Math.SQRT1_2, 1, 4).rotateY(Math.PI / 4).translate(0, 0.5, 0), [])
  useInstances(ref, items, (b, d) => {
    d.position.set(b.x, b.h, b.z)
    d.scale.set(b.w * 1.04, Math.min(b.w, b.d) * 0.45, b.d * 1.04)
    return ROOFS[b.style % ROOFS.length]
  })
  return (
    <instancedMesh ref={ref} args={[geo, undefined, items.length]} castShadow>
      <meshStandardMaterial roughness={0.8} flatShading />
    </instancedMesh>
  )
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
  const ref = useRef()
  const dashRef = useRef()
  const { strips, dashes } = useMemo(() => {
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
    // keep dashes off the speedway grounds
    return { strips, dashes: dashes.filter((t) => (t.x / GROUNDS.rx) ** 2 + (t.z / GROUNDS.rz) ** 2 > 1) }
  }, [])
  const geo = useMemo(() => new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), [])
  useInstances(ref, strips, (s, d) => {
    d.position.set(s.x, 0.02, s.z)
    d.scale.set(s.w, 1, s.d)
  })
  useInstances(dashRef, dashes, (t, d) => {
    d.position.set(t.x, 0.03, t.z)
    d.rotation.y = t.rot
    d.scale.set(0.25, 1, 2.6)
  })
  return (
    <>
      <instancedMesh ref={ref} args={[geo, undefined, strips.length]} receiveShadow>
        <meshStandardMaterial color="#4a4752" roughness={0.95} />
      </instancedMesh>
      <instancedMesh ref={dashRef} args={[geo, undefined, dashes.length]}>
        <meshStandardMaterial color="#f2f2f2" />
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
  const { blocks, roofs, units, lamps } = useMemo(() => {
    const all = buildings()
    const rand = seededRandom(12)
    const units = []
    for (const b of all) {
      if (b.roof) continue
      const n = 1 + Math.floor(rand() * 3)
      for (let k = 0; k < n; k++) {
        const s = 1.2 + rand() * 2
        units.push({ x: b.x + (rand() - 0.5) * (b.w - s - 1), z: b.z + (rand() - 0.5) * (b.d - s - 1), y: b.h, w: s, d: s, h: 0.8 + rand() * 1.6 })
      }
    }
    return {
      blocks: WALLS.map((_, k) => all.filter((b) => b.style === k)),
      roofs: all.filter((b) => b.roof),
      units,
      lamps: streetSpots().lamps,
    }
  }, [])

  return (
    <group>
      {/* pavement under the whole town */}
      <mesh rotation-x={-Math.PI / 2} position-y={0.005} receiveShadow>
        <planeGeometry args={[TOWN.x1 - TOWN.x0 + 200, TOWN.z1 - TOWN.z0 + 200]} />
        <meshStandardMaterial color="#c9c3b8" roughness={1} />
      </mesh>
      <Streets />
      {blocks.map((items, k) => (items.length ? <BuildingStyle key={k} style={k} items={items} /> : null))}
      <PitchedRoofs items={roofs} />
      <RooftopUnits items={units} />
      <StreetLamps items={lamps} />
    </group>
  )
}
