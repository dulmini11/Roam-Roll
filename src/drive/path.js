/*
 * A track's centre line as plain numbers, for fast "where am I on the road?" checks while driving.
 * build it once per track: makePath(curve, { half, wall })
 *   half = half the road's width · wall = distance from the centre line to the barrier's inner face
 */
export function makePath(curve, { half, wall, step = 0.5 }) {
  const length = curve.getLength()
  const n = Math.round(length / step)
  const x = new Float32Array(n)
  const y = new Float32Array(n)
  const z = new Float32Array(n)
  const tx = new Float32Array(n)
  const tz = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    const p = curve.getPointAt(i / n)
    const t = curve.getTangentAt(i / n)
    const l = Math.hypot(t.x, t.z) || 1
    x[i] = p.x
    y[i] = p.y
    z[i] = p.z
    tx[i] = t.x / l
    tz[i] = t.z / l
  }
  return { n, length, step: length / n, half, wall, x, y, z, tx, tz }
}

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
