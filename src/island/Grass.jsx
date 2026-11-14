import { useLayoutEffect, useMemo, useRef } from 'react'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { bakeParts, normalizeParts } from '../shared/kit'
import { scatterFree } from './layout'

const URL = '/models/island/grass_patch.glb'
useGLTF.preload(URL)

/**
 * Your grass patch has ~9,400 separate blades. Instead of copying the whole patch, cut out a
 * small round tuft (~70 blades) and scatter thousands of those. They're split into map tiles
 * so tiles out of view aren't drawn.
 */
function useTuft() {
  const scene = useGLTF(URL).scene
  return useMemo(() => {
    scene.updateMatrixWorld(true)
    const blades = []
    const box = new THREE.Box3()
    scene.traverse((o) => o.isMesh && [o.material].flat()[0]?.name === 'grass' && blades.push(o))
    const all = new THREE.Box3()
    blades.forEach((b) => all.union(box.setFromObject(b)))
    const centre = all.getCenter(new THREE.Vector3())
    const radius = all.getSize(new THREE.Vector3()).x * 0.045 // ≈ 70 blades
    const c = new THREE.Vector3()
    const tuft = blades.filter((b) => {
      box.setFromObject(b).getCenter(c)
      return Math.hypot(c.x - centre.x, c.z - centre.z) < radius
    })
    const parts = normalizeParts(bakeParts(tuft, scene, { doubleSide: true }), { length: 1 }) // 1 m across
    return parts
  }, [scene])
}

const TILE = 120 // metres per culling tile

export default function Grass({ count = 2200 }) {
  const parts = useTuft()
  const tiles = useMemo(() => {
    const map = new Map()
    for (const t of scatterFree(count, 91, { road: 8, pad: 2, coast: 6 })) {
      const key = `${Math.floor(t.x / TILE)},${Math.floor(t.z / TILE)}`
      if (!map.has(key)) map.set(key, [])
      map.get(key).push({ x: t.x, z: t.z, rot: t.r * Math.PI * 2, scale: 0.7 + t.s * 0.9 })
    }
    return [...map.values()]
  }, [count])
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
