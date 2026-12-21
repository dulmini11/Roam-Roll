import { locate, wallAt } from './path'

/*
 * Arcade car physics, with no three.js in it so it can also be run on its own for tuning.
 * Heading 0 looks along +Z; the car's numbers come from driveSpecs() in shared/driving.js.
 * `pace` (per location) scales the top speed so fast cars still suit a small, twisty track.
 */
const CAR = { halfLength: 2.05, halfWidth: 0.95 }
const SIDE_GRIP = 17 // sideways m/s² a car with grip 1 can hold
const REVERSE = 6 // m/s
const ROUGH = 0.45 // how much grass and sand beside the road slow the car

const clamp = (v, a, b) => Math.min(b, Math.max(a, v))

/** A car that hasn't been placed on the road yet */
export const makeCar = () => ({ steer: 0, hits: 0, spot: { i: 0, d: 0, nx: 0, nz: 0, y: 0 } })

/** Puts the car on the road at sample i, standing still and facing the right way. lane: -1 right … 1 left */
export function placeOnRoad(s, path, i, lane = 0) {
  const side = lane * path.half * 0.42
  s.x = path.x[i] - path.tz[i] * side
  s.z = path.z[i] + path.tx[i] * side
  s.h = Math.atan2(path.tx[i], path.tz[i])
  s.vx = s.vz = s.steer = s.speed = s.slip = s.push = s.yaw = s.impact = 0
  locate(path, s.x, s.z, i, s.spot)
  return s
}

/** One small step. input: { gas 0–1, brake 0–1, steer -1 (right) … 1 (left), drift bool } */
export function stepCar(s, input, spec, path, pace, dt) {
  let fx = Math.sin(s.h)
  let fz = Math.cos(s.h)
  let vf = s.vx * fx + s.vz * fz
  const top = spec.maxSpeed * pace

  s.steer += clamp(input.steer - s.steer, -dt * 7, dt * 7)

  // engine and brakes
  const before = vf
  if (input.brake > 0) vf = vf > 0.2 ? Math.max(0, vf - spec.brake * input.brake * dt) : Math.max(-REVERSE, vf - 7 * input.brake * dt)
  else if (input.gas > 0) vf += (vf < 0 ? spec.brake : spec.accel * Math.max(0, 1 - (vf / top) ** 2)) * input.gas * dt
  else vf -= Math.sign(vf) * Math.min(Math.abs(vf), (0.8 + Math.abs(vf) * 0.22) * dt)
  if (input.drift && vf > 2) vf -= 5 * dt
  s.push = (vf - before) / dt

  // turning: quick at low speed, limited by the tyres at high speed
  const v = Math.abs(vf)
  const turn = Math.min(spec.steer * Math.min(1, v / 5), (SIDE_GRIP * spec.grip * (input.drift ? 1.35 : 1)) / Math.max(v, 1))
  const yaw = turn * s.steer * Math.sign(vf)
  let slip = s.vx * fz - s.vz * fx // sideways speed, + = toward the car's left
  const vx = fx * vf + fz * slip
  const vz = fz * vf - fx * slip
  s.h += yaw * dt
  fx = Math.sin(s.h)
  fz = Math.cos(s.h)
  vf = vx * fx + vz * fz
  slip = vx * fz - vz * fx
  // tyres pull the slide back in line; slidey cars take longer
  slip *= Math.exp(-(11 - spec.drift * 11) * (input.drift ? 0.3 : 1) * dt)
  s.vx = fx * vf + fz * slip
  s.vz = fz * vf - fx * slip
  s.x += s.vx * dt
  s.z += s.vz * dt

  // barriers: the car's outline has to stay inside
  const at = locate(path, s.x, s.z, s.spot.i, s.spot)
  const rough = clamp((at.d - path.half - 1) / 2, 0, 1)
  if (rough > 0 && v > 8) {
    const slow = 1 - ROUGH * rough * dt
    s.vx *= slow
    s.vz *= slow
  }
  s.impact = 0
  const reach = Math.abs(fx * at.nx + fz * at.nz) * CAR.halfLength + Math.abs(fz * at.nx - fx * at.nz) * CAR.halfWidth
  const over = at.d + reach - wallAt(path, at.i, at.nx, at.nz)
  if (over > 0) {
    s.x -= at.nx * over
    s.z -= at.nz * over
    const out = s.vx * at.nx + s.vz * at.nz
    if (out > 0) {
      s.impact = out
      if (out > 3) s.hits++
      // bounce a little and scrape off speed: glancing touches cost little, head-on hits a lot
      const keep = 1 - Math.min(0.65, out * 0.07)
      s.vx = (s.vx - at.nx * out * 1.2) * keep
      s.vz = (s.vz - at.nz * out * 1.2) * keep
      // nudge the nose along the barrier so the car doesn't get stuck on it
      const i = at.i
      const along = Math.sign(fx * path.tx[i] + fz * path.tz[i]) || 1
      const want = Math.atan2(path.tx[i] * along, path.tz[i] * along)
      const off = Math.atan2(Math.sin(want - s.h), Math.cos(want - s.h))
      s.h += off * Math.min(1, out * 0.012 + dt * 2)
    }
  }
  s.speed = s.vx * fx + s.vz * fz
  s.slip = s.vx * fz - s.vz * fx
  s.yaw = yaw
  return s
}
