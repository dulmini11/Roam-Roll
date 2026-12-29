import * as THREE from 'three'

/**
 * A rougher copy of a shape for seeing from far away: points close together become one, and triangles that
 * vanish are left out. `cell` = how close, in the shape's own units.
 */
export function rougher(geometry, cell) {
  const { position, normal, uv } = geometry.attributes
  const ids = new Map()
  const from = []
  const index = []
  const id = (v) => {
    const key = `${Math.round(position.getX(v) / cell)},${Math.round(position.getY(v) / cell)},${Math.round(position.getZ(v) / cell)}` +
      (uv ? `,${Math.round(uv.getX(v) * 8)},${Math.round(uv.getY(v) * 8)}` : '') // points with different colours stay apart
    if (!ids.has(key)) ids.set(key, from.push(v) - 1)
    return ids.get(key)
  }
  const count = geometry.index ? geometry.index.count : position.count
  const at = (i) => (geometry.index ? geometry.index.getX(i) : i)
  const seen = new Set()
  for (let i = 0; i < count; i += 3) {
    const a = id(at(i)), b = id(at(i + 1)), c = id(at(i + 2))
    if (a === b || b === c || a === c) continue
    const key = [a, b, c].sort((x, y) => x - y).join()
    if (seen.has(key)) continue
    seen.add(key)
    index.push(a, b, c)
  }
  const out = new THREE.BufferGeometry()
  for (const [name, a] of Object.entries({ position, normal, uv })) {
    if (!a) continue
    const data = new Float32Array(from.length * a.itemSize)
    from.forEach((v, i) => { for (let k = 0; k < a.itemSize; k++) data[i * a.itemSize + k] = a.getComponent(v, k) })
    out.setAttribute(name, new THREE.BufferAttribute(data, a.itemSize))
  }
  return out.setIndex(index)
}

/** The same for leaves, which are separate flat cards: keeps one card in `every`, made bigger to fill the gaps */
export function fewerLeaves(geometry, every, grow) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry
  const p = g.attributes.position
  // triangles that share a corner belong to one card
  const tris = p.count / 3
  const parent = Array.from({ length: tris }, (_, i) => i)
  const find = (i) => { while (parent[i] !== i) i = parent[i] = parent[parent[i]]; return i }
  const corner = new Map()
  for (let v = 0; v < p.count; v++) {
    const key = `${p.getX(v).toFixed(5)},${p.getY(v).toFixed(5)},${p.getZ(v).toFixed(5)}`
    const t = (v / 3) | 0
    if (corner.has(key)) parent[find(t)] = find(corner.get(key))
    else corner.set(key, t)
  }
  const cards = new Map()
  for (let t = 0; t < tris; t++) { const r = find(t); if (!cards.has(r)) cards.set(r, []); cards.get(r).push(t) }
  const kept = [...cards.values()].filter((_, i) => i % every === 0)
  const total = kept.reduce((n, c) => n + c.length, 0) * 3
  const out = new THREE.BufferGeometry()
  for (const name of ['position', 'normal', 'uv']) if (g.attributes[name]) out.setAttribute(name, new THREE.BufferAttribute(new Float32Array(total * g.attributes[name].itemSize), g.attributes[name].itemSize))
  let w = 0
  const mid = new THREE.Vector3(), q = new THREE.Vector3()
  for (const card of kept) {
    mid.set(0, 0, 0)
    for (const t of card) for (let k = 0; k < 3; k++) mid.add(q.fromBufferAttribute(p, t * 3 + k))
    mid.divideScalar(card.length * 3)
    for (const t of card) for (let k = 0; k < 3; k++, w++) {
      const v = t * 3 + k
      q.fromBufferAttribute(p, v).sub(mid).multiplyScalar(grow).add(mid)
      out.attributes.position.setXYZ(w, q.x, q.y, q.z)
      if (g.attributes.normal) out.attributes.normal.setXYZ(w, g.attributes.normal.getX(v), g.attributes.normal.getY(v), g.attributes.normal.getZ(v))
      if (g.attributes.uv) out.attributes.uv.setXY(w, g.attributes.uv.getX(v), g.attributes.uv.getY(v))
    }
  }
  return out
}

/** Rougher copies of a baked model's parts */
export const roughParts = (parts, cell) => parts.map((p) => ({ ...p, geometry: rougher(p.geometry, cell) }))
