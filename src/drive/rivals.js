import { makeCar, placeOnRoad, stepCar } from './physics'
import { wallAt } from './path'

/*
 * Computer drivers. They use the same physics as the player and the same car numbers, so a race is fair
 * in any car. `skill` = how much of the ideal speed they dare to use; it changes with the gap to the
 * player, so the race stays close without ever being out of reach.
 */
const clamp = (v, a, b) => Math.min(b, Math.max(a, v))

// fastest sensible speed at every sample: slow enough for the bend, braking early enough before it
function speedLimits(path, spec) {
  const { n, step, tx, tz } = path
  const k = 8
  const out = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    const a = (i - k + n) % n
    const b = (i + k) % n
    const bend = Math.abs(Math.atan2(tx[a] * tz[b] - tz[a] * tx[b], tx[a] * tx[b] + tz[a] * tz[b])) / (2 * k * step)
    out[i] = Math.min(200, Math.sqrt(13.6 * spec.grip * (1 / Math.max(bend, 1e-5) + 1)))
  }
  for (let j = 2 * n - 1; j >= 0; j--) {
    const i = j % n
    out[i] = Math.min(out[i], Math.sqrt(out[(i + 1) % n] ** 2 + 1.4 * spec.brake * step))
  }
  return out
}

/**
 * startAt: metres from the start line · lane: -1 (right) … 1 (left) · wait: seconds it stands still after "Go!"
 * skill: [slowest, normal, fastest] · hunt: true for the police, who speed up when they fall behind
 */
export function makeRival(path, spec, { startAt, lane = 0, wait = 0, skill, hunt = false }) {
  const car = makeCar()
  const i = (Math.round(startAt / path.step) + path.n) % path.n
  placeOnRoad(car, path, i, lane)
  return { car, spec, lane, wait, skill, hunt, driven: startAt, at: i, limits: speedLimits(path, spec) }
}

export function stepRival(r, path, pace, playerDriven, dt) {
  const { car, spec } = r
  if (r.wait > 0) {
    r.wait -= dt
    return
  }
  const { n, step } = path
  const lead = r.driven - playerDriven // metres in front of the player
  const [slow, normal, fast] = r.skill
  const skill = r.hunt ? clamp(normal + (-lead - 28) * 0.005, slow, fast) : clamp(normal - lead * 0.003, slow, fast)
  const v = Math.max(0, car.speed)
  const j = (car.spot.i + Math.round((3.5 + v * 0.32) / step)) % n
  const side = r.lane * path.half * 0.42
  const e = Math.atan2(path.x[j] - path.tz[j] * side - car.x, path.z[j] + path.tx[j] * side - car.z) - car.h
  const off = Math.atan2(Math.sin(e), Math.cos(e))
  const want = Math.min(r.limits[car.spot.i], spec.maxSpeed * pace) * skill
  stepCar(car, { gas: v < want ? 1 : 0, brake: v > want + 1 ? 1 : 0, steer: clamp(off * 3, -1, 1), drift: false }, spec, path, pace, dt)
  let moved = car.spot.i - r.at
  if (moved > n / 2) moved -= n
  if (moved < -n / 2) moved += n
  r.at = car.spot.i
  r.driven += moved * step
}

const LONG = 4.1
const WIDE = 1.95
/** Two cars that touch push each other apart */
export function bump(a, b, path) {
  const dx = b.x - a.x
  const dz = b.z - a.z
  if (dx * dx + dz * dz > LONG * LONG || Math.abs(a.spot.y - b.spot.y) > 2) return
  const fx = Math.sin(a.h)
  const fz = Math.cos(a.h)
  const ahead = dx * fx + dz * fz
  const left = dx * fz - dz * fx
  const overLong = LONG - Math.abs(ahead)
  const overWide = WIDE - Math.abs(left)
  if (overLong <= 0 || overWide <= 0) return
  // push along whichever way needs the smaller move: sideways, or nose to tail
  const sideways = overWide < overLong
  const s = Math.sign(sideways ? left : ahead) || 1
  const nx = (sideways ? fz : fx) * s
  const nz = (sideways ? -fx : fz) * s
  const push = (sideways ? overWide : overLong) / 2
  const closing = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz
  a.impact = Math.max(a.impact, closing) // for the crash sound and the camera
  for (const [c, k] of [[a, -1], [b, 1]]) {
    // never through a barrier
    const room = wallAt(path, c.spot.i, nx * k, nz * k) - c.spot.d - 1
    const move = Math.min(push, Math.max(0, room))
    c.x += nx * k * move
    c.z += nz * k * move
    if (closing > 0) {
      c.vx += nx * k * closing * 0.6
      c.vz += nz * k * closing * 0.6
    }
  }
}
