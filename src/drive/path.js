/*
 * A track's centre line as plain numbers, for fast "where am I on the road?" checks while driving.
 * build it once per track: makePath(curve, { half, wall })
 *   half = half the road's width
 *   wall = distance from the centre line to the barrier's inner face: a number, or (u, side) => number
 *          with u = 0–1 along the curve and side = 1 left / -1 right
 *   start = [x, z, y] of the start line (sample 0); the curve's own start if left out
 *   scale = size of the car's world here: 1.5 means 1 car metre is 1.5 units of the scene (for toy-sized worlds)
 */
export function makePath(curve, { half, wall, start, scale = 1, step = 0.5 }) {
  const length = curve.getLength() / scale
  const n = Math.round(length / step)
  const x = new Float32Array(n)
  const y = new Float32Array(n)
  const z = new Float32Array(n)
  const tx = new Float32Array(n)
  const tz = new Float32Array(n)
  const slope = new Float32Array(n) // climb per metre
  let u0 = 0
  if (start) {
    let best = Infinity
    for (let i = 0; i < n; i++) {
      const p = curve.getPointAt(i / n)
      const d = (p.x - start[0]) ** 2 + (p.z - start[1]) ** 2 + (p.y - (start[2] ?? 0)) ** 2 * 100
      if (d < best) (best = d), (u0 = i / n)
    }
  }
  const sides = [new Float32Array(n), new Float32Array(n)] // barrier distance: left, right
  for (let i = 0; i < n; i++) {
    const u = (u0 + i / n) % 1
    const p = curve.getPointAt(u)
    const t = curve.getTangentAt(u)
    const l = Math.hypot(t.x, t.z) || 1
    x[i] = p.x / scale
    y[i] = p.y / scale
    z[i] = p.z / scale
    tx[i] = t.x / l
    tz[i] = t.z / l
    for (const k of [0, 1]) sides[k][i] = (typeof wall === 'function' ? wall(u, k ? -1 : 1) : wall) / scale
  }
  const d = length / n
  for (let i = 0; i < n; i++) slope[i] = (y[(i + 2) % n] - y[(i - 2 + n) % n]) / (4 * d)
  // where the barrier comes closer (a bridge, say), funnel the car in gently instead of all at once
  const funnel = 0.22 * d
  for (const w of sides)
    for (let k = 0; k < 2 * n; k++) {
      const a = k % n
      const b = (k + 1) % n
      w[b] = Math.min(w[b], w[a] + funnel)
      const c = n - 1 - a
      const e = (c - 1 + n) % n
      w[e] = Math.min(w[e], w[c] + funnel)
    }
  return { n, length, step: d, scale, half: half / scale, wallL: sides[0], wallR: sides[1], x, y, z, tx, tz, slope }
}

/** Barrier distance on the side of the road that direction (nx, nz) points to */
export const wallAt = (path, i, nx, nz) => (nx * -path.tz[i] + nz * path.tx[i] > 0 ? path.wallL[i] : path.wallR[i])

/**
 * Nearest point of the road to (px, pz), looking only near sample `from` so the car can't
 * jump to another part of the track that happens to pass close by. `from` = -1 searches everywhere.
 * Writes into `out`: i (sample), d (distance), nx/nz (direction from the road's centre to the car), y (road height)
 */
export function locate(path, px, pz, from, out) {
  const { n, x, y, z } = path
  const reach = from < 0 ? n >> 1 : Math.ceil(12 / path.step)
  const at = from < 0 ? 0 : from
  let best = at
  let bestD = Infinity
  for (let k = -reach; k <= reach; k++) {
    const i = (at + k + n) % n
    const d = (x[i] - px) ** 2 + (z[i] - pz) ** 2
    if (d < bestD) {
      bestD = d
      best = i
    }
  }
  // slide along the two short pieces next to the nearest sample for a smooth answer
  let cx = x[best]
  let cz = z[best]
  let cy = y[best]
  for (const j of [(best + 1) % n, (best - 1 + n) % n]) {
    const ex = x[j] - x[best]
    const ez = z[j] - z[best]
    const f = Math.min(1, Math.max(0, ((px - x[best]) * ex + (pz - z[best]) * ez) / (ex * ex + ez * ez)))
    const qx = x[best] + ex * f
    const qz = z[best] + ez * f
    const d = (qx - px) ** 2 + (qz - pz) ** 2
    if (d < bestD) {
      bestD = d
      cx = qx
      cz = qz
      cy = y[best] + (y[j] - y[best]) * f
    }
  }
  const d = Math.sqrt(bestD)
  out.i = best
  out.d = d
  out.y = cy
  out.nx = d > 1e-4 ? (px - cx) / d : 0
  out.nz = d > 1e-4 ? (pz - cz) / d : 0
  return out
}
