import { useMemo } from 'react'
import * as THREE from 'three'
import Instanced from './Instanced'
import { scatter, roadCurve, ROAD_WIDTH, WORLD_SIZE } from './track'

// Rocks, bushes, flowers, street lamps, houses and the boundary fence
export default function Props() {
  return (
    <group>
      <Rocks />
      <Bushes />
      <Flowers />
      <Lamps />
      <Houses />
      <Fence />
    </group>
  )
}

export function Rocks({ items: given }) {
  const items = useMemo(() => given ?? scatter(70, 11, { roadGap: 7 }), [given])
  const geo = useMemo(() => new THREE.DodecahedronGeometry(1, 0), [])
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#a7a1ae', flatShading: true }), [])
  const place = useMemo(
    () => (t, d) => {
      const s = 0.4 + t.s * 1.1
      d.position.set(t.x, s * 0.3, t.z)
      d.rotation.set(t.r * 4, t.s * 5, t.r)
      d.scale.set(s, s * 0.7, s * (0.8 + t.r * 0.4))
    },
    []
  )
  return <Instanced items={items} geometry={geo} material={mat} place={place} />
}

export function Bushes({ items: given }) {
  const items = useMemo(() => given ?? scatter(140, 23, { roadGap: 6 }), [given])
  const geo = useMemo(() => new THREE.IcosahedronGeometry(0.9, 0), [])
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#5fae4f', flatShading: true }), [])
  const place = useMemo(
    () => (t, d) => {
      const s = 0.6 + t.s * 0.8
      d.position.set(t.x, s * 0.5, t.z)
      d.rotation.set(t.r, t.s * 6, 0)
      d.scale.set(s * 1.3, s, s * 1.1)
    },
    []
  )
  return <Instanced items={items} geometry={geo} material={mat} place={place} />
}

export function Flowers({ items: given }) {
  const items = useMemo(() => given ?? scatter(400, 31, { roadGap: 6, lakeGap: 1 }), [given])
  const colors = ['#ff8fab', '#ffd166', '#ffffff', '#c39bff']
  const groups = useMemo(() => colors.map((_, k) => items.filter((_, i) => i % colors.length === k)), [items])
  const geo = useMemo(() => new THREE.IcosahedronGeometry(0.22, 0), [])
  const mats = useMemo(() => colors.map((c) => new THREE.MeshStandardMaterial({ color: c, flatShading: true })), [])
  const place = useMemo(
    () => (t, d) => {
      d.position.set(t.x, 0.25, t.z)
      d.scale.setScalar(0.7 + t.s * 0.6)
    },
    []
  )
  return groups.map((g, k) => (
    <Instanced key={k} items={g} geometry={geo} material={mats[k]} place={place} castShadow={false} />
  ))
}

function Lamps() {
  const items = useMemo(() => {
    const count = Math.floor(roadCurve.getLength() / 28)
    const p = new THREE.Vector3()
    const t = new THREE.Vector3()
    return Array.from({ length: count }, (_, i) => {
      const u = i / count + 0.01
      roadCurve.getPointAt(u, p)
      roadCurve.getTangentAt(u, t)
      const side = i % 2 ? 1 : -1
      const off = (ROAD_WIDTH / 2 + 2) * side
      return {
        x: p.x - t.z * off,
        z: p.z + t.x * off,
        // arm points toward the road
        angle: Math.atan2(t.x, t.z) + (side > 0 ? 0 : Math.PI),
      }
    })
  }, [])

  const g = useMemo(
    () => ({
      pole: new THREE.CylinderGeometry(0.12, 0.16, 5, 6).translate(0, 2.5, 0),
      arm: new THREE.BoxGeometry(1.4, 0.14, 0.14).translate(0.6, 5, 0),
      bulb: new THREE.SphereGeometry(0.3, 8, 6).translate(1.25, 4.8, 0),
    }),
    []
  )
  const m = useMemo(
    () => ({
      metal: new THREE.MeshStandardMaterial({ color: '#3b2a3f', roughness: 0.6 }),
      bulb: new THREE.MeshStandardMaterial({ color: '#fff1b8', emissive: '#ffd56b', emissiveIntensity: 1.2 }),
    }),
    []
  )
  const place = useMemo(
    () => (t, d) => {
      d.position.set(t.x, 0, t.z)
      d.rotation.y = t.angle
    },
    []
  )
  return (
    <>
      <Instanced items={items} geometry={g.pole} material={m.metal} place={place} />
      <Instanced items={items} geometry={g.arm} material={m.metal} place={place} />
      <Instanced items={items} geometry={g.bulb} material={m.bulb} place={place} castShadow={false} />
    </>
  )
}

function Houses() {
  const items = useMemo(() => scatter(14, 77, { roadGap: 14, lakeGap: 8, edge: 20 }), [])
  const walls = ['#fffaf0', '#ffe3b3', '#cfe8ff', '#ffd6dc']
  const roofs = ['#e2595f', '#5b7fd6', '#3b2a3f', '#f08a4b']
  return items.map((h, i) => {
    const w = 4 + h.s * 3
    const d = 4 + h.r * 2
    const ht = 3 + h.s * 1.5
    return (
      <group key={i} position={[h.x, 0, h.z]} rotation={[0, h.r * Math.PI * 2, 0]}>
        <mesh position={[0, ht / 2, 0]} castShadow receiveShadow>
          <boxGeometry args={[w, ht, d]} />
          <meshStandardMaterial color={walls[i % walls.length]} />
        </mesh>
        <mesh position={[0, ht + 1.1, 0]} rotation={[0, Math.PI / 4, 0]} scale={[w * 0.75, 1, d * 0.75]} castShadow>
          <coneGeometry args={[1, 2.2, 4]} />
          <meshStandardMaterial color={roofs[i % roofs.length]} flatShading />
        </mesh>
        <mesh position={[0, 0.9, d / 2 + 0.01]}>
          <planeGeometry args={[0.9, 1.8]} />
          <meshStandardMaterial color="#8a5a3c" />
        </mesh>
        {[-1, 1].map((s) => (
          <mesh key={s} position={[s * w * 0.28, ht * 0.6, d / 2 + 0.01]}>
            <planeGeometry args={[0.8, 0.8]} />
            <meshStandardMaterial color="#9fd8ff" emissive="#4aa3d8" emissiveIntensity={0.3} />
          </mesh>
        ))}
      </group>
    )
  })
}

function Fence() {
  const half = WORLD_SIZE / 2 - 2
  const items = useMemo(() => {
    const list = []
    const step = 4
    for (let v = -half; v <= half; v += step) {
      list.push({ x: v, z: -half, rot: 0 })
      list.push({ x: v, z: half, rot: 0 })
      list.push({ x: -half, z: v, rot: Math.PI / 2 })
      list.push({ x: half, z: v, rot: Math.PI / 2 })
    }
    return list
  }, [half])
  const g = useMemo(
    () => ({
      post: new THREE.BoxGeometry(0.3, 1.4, 0.3).translate(-2, 0.7, 0),
      rail: new THREE.BoxGeometry(4, 0.2, 0.12),
    }),
    []
  )
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#fffaf0' }), [])
  const placePost = useMemo(() => (t, d) => {
    d.position.set(t.x, 0, t.z)
    d.rotation.y = t.rot
  }, [])
  const placeLow = useMemo(() => (t, d) => {
    d.position.set(t.x, 0.5, t.z)
    d.rotation.y = t.rot
  }, [])
  const placeHigh = useMemo(() => (t, d) => {
    d.position.set(t.x, 1.1, t.z)
    d.rotation.y = t.rot
  }, [])
  return (
    <>
      <Instanced items={items} geometry={g.post} material={mat} place={placePost} />
      <Instanced items={items} geometry={g.rail} material={mat} place={placeLow} />
      <Instanced items={items} geometry={g.rail} material={mat} place={placeHigh} />
    </>
  )
}
