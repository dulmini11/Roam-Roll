import { useLayoutEffect, useMemo, useRef } from 'react'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { bakeParts, normalizeParts } from './kit'

const URL = '/models/grass_patch.glb'
useGLTF.preload(URL)

/**
 * Your grass patch has ~9,400 separate blades. Copying the whole patch would be far too heavy,
 * so a small round tuft is cut out of it and thousands of tufts are scattered instead.
 * `share` = how much of the patch width the tuft takes (0.035 ≈ 40 blades).
 */
function useTuft(share) {
  const scene = useGLTF(URL).scene
  return useMemo(() => {
    scene.updateMatrixWorld(true)
    const blades = []
    const box = new THREE.Box3()
    scene.traverse((o) => o.isMesh && [o.material].flat()[0]?.name === 'grass' && blades.push(o))
    const all = new THREE.Box3()
    blades.forEach((b) => all.union(box.setFromObject(b)))
    const centre = all.getCenter(new THREE.Vector3())
    const radius = all.getSize(new THREE.Vector3()).x * share
    const c = new THREE.Vector3()
    const tuft = blades.filter((b) => {
      box.setFromObject(b).getCenter(c)
      return Math.hypot(c.x - centre.x, c.z - centre.z) < radius
    })
    return normalizeParts(bakeParts(tuft, scene, { doubleSide: true }), { length: 1 }) // 1 m across
  }, [scene, share])
}

/**
 * Grass tufts at `spots` ({ x, z, r, s }), grouped into map tiles so tiles out of view aren't drawn.
 * `size` scales every tuft (metres across).
 */
export default function GrassTufts({ spots, share = 0.035, size = 1, tile = 80 }) {
  const parts = useTuft(share)
  const tiles = useMemo(() => {
    const map = new Map()
    for (const t of spots) {
      const key = `${Math.floor(t.x / tile)},${Math.floor(t.z / tile)}`
      if (!map.has(key)) map.set(key, [])
      map.get(key).push({ x: t.x, z: t.z, rot: t.r * Math.PI * 2, scale: size * (0.7 + t.s * 0.9) })
    }
    return [...map.values()]
  }, [spots, size, tile])
  return tiles.map((items, i) => <Tile key={i} parts={parts} items={items} />)
}

function Tile({ parts, items }) {
  const refs = useRef([])
  useLayoutEffect(() => {
    const d = new THREE.Object3D()
    items.forEach((it, i) => {
      d.position.set(it.x, 0, it.z)
      d.rotation.set(0, it.rot, 0)
      d.scale.setScalar(it.scale)
      d.updateMatrix()
      refs.current.forEach((m) => m.setMatrixAt(i, d.matrix))
    })
    refs.current.forEach((m) => {
      m.instanceMatrix.needsUpdate = true
      m.computeBoundingSphere() // lets three skip tiles that are off screen
    })
  }, [items])
  return parts.map((p, i) => (
    <instancedMesh key={i} ref={(el) => el && (refs.current[i] = el)} args={[p.geometry, p.material, items.length]} receiveShadow />
  ))
}
