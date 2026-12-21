import { useMemo } from 'react'
import * as THREE from 'three'
import Instanced from '../world/Instanced'

// points along the barrier on one side of the road, skipping the folds on the inside of tight corners
function edge(path, side) {
  const { n, x, z, tx, tz } = path
  const out = []
  const wall = side > 0 ? path.wallL : path.wallR
  for (let i = 0; i < n; i++) {
    const offset = wall[i] + 0.12
    const reach = Math.ceil((offset * 3) / path.step)
    const px = x[i] - tz[i] * offset * side
    const pz = z[i] + tx[i] * offset * side
    let clear = true
    for (let k = -reach; clear && k <= reach; k++) {
      const j = (i + k + n) % n
      if ((x[j] - px) ** 2 + (z[j] - pz) ** 2 < (offset - 0.03) ** 2) clear = false
    }
    if (clear) out.push([px, path.y[i], pz])
  }
  return out
}

/** A low white fence along both sides of the road, at the line where the car is stopped */
export default function Barriers({ path, gap = 2.4 }) {
  const rails = useMemo(() => {
    const list = []
    for (const side of [1, -1]) {
      const pts = edge(path, side)
      const kept = [pts[0]]
      for (const p of pts) {
        const a = kept[kept.length - 1]
        if (Math.hypot(p[0] - a[0], p[2] - a[2]) >= gap) kept.push(p)
      }
      kept.forEach((a, i) => {
        const b = kept[(i + 1) % kept.length]
        const dx = b[0] - a[0]
        const dz = b[2] - a[2]
        list.push({ a, x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, z: (a[2] + b[2]) / 2, len: Math.hypot(dx, dz), rot: Math.atan2(-dz, dx) })
      })
    }
    return list
  }, [path, gap])

  const g = useMemo(() => ({ post: new THREE.BoxGeometry(0.16, 0.8, 0.16).translate(0, 0.4, 0), rail: new THREE.BoxGeometry(1, 0.15, 0.08) }), [])
  const m = useMemo(() => new THREE.MeshStandardMaterial({ color: '#fffaf0', roughness: 0.8 }), [])
  const place = useMemo(() => {
    const rail = (h) => (r, d) => {
      d.position.set(r.x, r.y + h, r.z)
      d.rotation.y = r.rot
      d.scale.x = r.len + 0.06
    }
    return {
      post: (r, d) => {
        d.position.set(...r.a)
        d.rotation.y = r.rot
      },
      low: rail(0.32),
      high: rail(0.64),
    }
  }, [])

  return (
    <group>
      <Instanced items={rails} geometry={g.post} material={m} place={place.post} />
      <Instanced items={rails} geometry={g.rail} material={m} place={place.low} />
      <Instanced items={rails} geometry={g.rail} material={m} place={place.high} />
    </group>
  )
}
