import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { useTexture } from '@react-three/drei'
import { FACADES, buildCity, nightWall } from './facades'
import { lots } from './layout'

const DIR = '/models/night/hk/'
const NAMES = Object.keys(FACADES)
export const FILES = [...NAMES.map((n) => `${DIR}${n}.webp`), ...NAMES.map((n) => `${DIR}${n}_lights.webp`), ...['concrete', 'shops', 'signs'].map((n) => `${DIR}${n}.webp`)]

/** Shared materials: `walls` (one per building front), concrete, shops, signs */
export function useNightMaterials() {
  const tex = useTexture(FILES)
  return useMemo(() => {
    tex.forEach((t) => {
      t.colorSpace = THREE.SRGBColorSpace
      t.wrapS = t.wrapT = THREE.RepeatWrapping
      t.anisotropy = 8
    })
    const walls = {}
    NAMES.forEach((n, i) => {
      const lights = tex[NAMES.length + i]
      lights.repeat.setScalar(1 / FACADES[n].tiles) // covers several copies of the wall
      // pale stone and white slabs are lit from below, like a grand hotel
      const lit = n === 'marble' ? { street: 0.62, sky: 0.09, reach: 24 } : n === 'terrace' ? { street: 0.42, sky: 0.09, reach: 20 } : { street: 0.55, sky: 0.12, reach: 12 }
      walls[n] = nightWall({ map: tex[i], emissiveMap: lights, emissive: '#ffffff', emissiveIntensity: 1.35 }, lit)
    })
    const [concrete, shops, signs] = tex.slice(NAMES.length * 2)
    return {
      walls,
      concrete: nightWall({ map: concrete, color: '#6f6c70', roughness: 0.45 }, { street: 0.25 }), // dark polished stone
      trim: nightWall({ color: '#e9e5de' }, { street: 0.4, sky: 0.09, reach: 20 }),
      led: new THREE.MeshBasicMaterial({ color: new THREE.Color(1.7, 1.2, 0.62), toneMapped: false }),
      shops: new THREE.MeshBasicMaterial({ map: shops, color: new THREE.Color(1.15, 1.08, 1.0) }),
      signs: new THREE.MeshBasicMaterial({ map: signs, color: new THREE.Color(0.95, 0.95, 0.95) }),
      beacons: new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 0.15, 0.1), toneMapped: false }),
    }
  }, [tex])
}

// lower beside the track so the camera sees over them, a taller skyline further out
export function heightFor(l) {
  const [a, b] = l.near < 70 ? [18, 38] : l.near < 160 ? [28, 72] : [48, 118]
  return a + ((l.r * 13) % 1) * (b - a)
}

/** The city's realistic buildings, all merged: one draw per material */
export default function RealBuildings() {
  const mats = useNightMaterials()
  const meshes = useMemo(() => {
    const out = buildCity(lots(), heightFor)
    return [
      ...Object.entries(out.facades).map(([n, q]) => [n, q, mats.walls[n], true]),
      ['concrete', out.concrete, mats.concrete, true],
      ['trim', out.trim, mats.trim, true],
      ['led', out.led, mats.led, false],
      ['shops', out.shops, mats.shops, false],
      ['signs', out.signs, mats.signs, false],
      ['beacons', out.beacons, mats.beacons, false],
    ]
      .filter(([, q]) => q.i.length)
      .map(([name, q, material, solid]) => ({ name, geometry: q.geometry(), material, solid }))
  }, [mats])
  useEffect(() => () => meshes.forEach((m) => m.geometry.dispose()), [meshes])
  return meshes.map((m) => <mesh key={m.name} name={m.name} geometry={m.geometry} material={m.material} castShadow={m.solid} receiveShadow={m.solid} />)
}
