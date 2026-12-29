import { locate, wallAt } from './path'

/*
 * Arcade car physics, with no three.js in it so it can also be run on its own for tuning.
 * Heading 0 looks along +Z; the car's numbers come from driveSpecs() in shared/driving.js.
 * `pace` (per location) scales the top speed so fast cars still suit a small, twisty track.
 */
const CAR = { halfLength: 2.05, halfWidth: 0.95 }
const SIDE_GRIP = 17 // sideways m/s² a car with grip 1 can hold
const REVERSE = 6 // m/s
const DRIFT_FROM = 9 // m/s needed to throw the tail out
const ROUGH = 0.45 // how much grass and sand beside the road slow the car

const clamp = (v, a, b) => Math.min(b, Math.max(a, v))

/** A car that hasn't been placed on the road yet */
export const makeCar = () => ({ steer: 0, hits: 0, tail: 0, side: 0, flick: 0, spot: { i: 0, d: 0, nx: 0, nz: 0, y: 0 } })

/** Puts the car on the road at sample i, standing still and facing the right way. lane: -1 right … 1 left */
export function placeOnRoad(s, path, i, lane = 0) {
  const side = lane * path.half * 0.42
  s.x = path.x[i] - path.tz[i] * side
  s.z = path.z[i] + path.tx[i] * side
  s.h = Math.atan2(path.tx[i], path.tz[i])
  s.vx = s.vz = s.steer = s.speed = s.slip = s.push = s.yaw = s.impact = s.tail = s.side = s.flick = 0
  locate(path, s.x, s.z, i, s.spot)
  return s
}

/*
 * Drifting: hold the key and steer, and the tail swings out and stays out. The car then travels one way
 * (`travel`) while its nose points `tail` radians further into the corner. The slide
 * follows the road by itself; steering pulls it to that side, and steering against it for a moment swings the
 * tail over.
 * Letting go straightens the car without losing its speed. side: 1 = nose to the left, -1 = right, 0 = no drift.
 */
function slide(s, input, spec, path, top, v, dt) {
  const travel = Math.atan2(s.vx, s.vz)
  const held = input.drift && v > DRIFT_FROM * 0.65
  const into = s.steer * s.side // 1 = into the corner, -1 = against it
  s.flick = held && into < -0.8 ? s.flick + dt : 0
  if (s.flick > 0.45) {
    s.side = -s.side
    s.flick = 0
  }
  const want = held ? s.side * clamp(0.38 + spec.drift * 0.35 + 0.17 * into, 0.12, 0.75) : 0
  s.tail += (want - s.tail) * (1 - Math.exp(-(held ? 4.5 : 6.5) * dt))
  // sliding tyres scrub off speed, the engine puts some of it back
  const before = v
  if (input.brake > 0) v = Math.max(0, v - spec.brake * 0.7 * input.brake * dt)
  else if (input.gas > 0) v += spec.accel * 0.8 * Math.max(0, 1 - (v / top) ** 2) * input.gas * dt
  else v -= (0.8 + v * 0.22) * dt
  v = Math.max(0, v - 7 * Math.abs(Math.sin(s.tail)) * dt)
  s.push = (v - before) / dt
  const hold = Math.min(spec.steer, (SIDE_GRIP * spec.grip * (held ? 1.2 : 1)) / Math.max(v, 1))
  let yaw = hold * s.steer
  if (held) {
    // where the road goes a moment from now, in the direction the car is driving it
    const { tx, tz, n, step } = path
    const on = Math.sin(travel) * tx[s.spot.i] + Math.cos(travel) * tz[s.spot.i] < 0 ? -1 : 1
    const i = (s.spot.i + on * Math.round((2 + v * 0.3) / step) + n) % n
    const off = Math.atan2(tx[i] * on, tz[i] * on) - travel
    yaw = clamp(Math.atan2(Math.sin(off), Math.cos(off)) * 3, -hold, hold) * 0.85 + hold * 0.4 * s.steer
  }
  const way = travel + yaw * dt
  s.vx = Math.sin(way) * v
  s.vz = Math.cos(way) * v
  s.h = way + s.tail
  if (!held && Math.abs(s.tail) < 0.04) s.side = 0
  return yaw
}

/** One small step. input: { gas 0–1, brake 0–1, steer -1 (right) … 1 (left), drift bool } */
export function stepCar(s, input, spec, path, pace, dt) {
  const top = spec.maxSpeed * pace
  s.steer += clamp(input.steer - s.steer, -dt * 7, dt * 7)
  let fx = Math.sin(s.h)
  let fz = Math.cos(s.h)
  let vf = s.vx * fx + s.vz * fz

  if (!s.side && input.drift && vf > DRIFT_FROM && Math.abs(s.steer) > 0.45) {
    s.side = Math.sign(s.steer)
    s.tail = Math.atan2(Math.sin(s.h - Math.atan2(s.vx, s.vz)), Math.cos(s.h - Math.atan2(s.vx, s.vz)))
  }
  let v = Math.hypot(s.vx, s.vz)
  let yaw
  if (s.side) {
    yaw = slide(s, input, spec, path, top, v, dt)
    fx = Math.sin(s.h)
    fz = Math.cos(s.h)
  } else {
    // engine and brakes
    const before = vf
    if (input.brake > 0) vf = vf > 0.2 ? Math.max(0, vf - spec.brake * input.brake * dt) : Math.max(-REVERSE, vf - 7 * input.brake * dt)
    else if (input.gas > 0) vf += (vf < 0 ? spec.brake : spec.accel * Math.max(0, 1 - (vf / top) ** 2)) * input.gas * dt
    else vf -= Math.sign(vf) * Math.min(Math.abs(vf), (0.8 + Math.abs(vf) * 0.22) * dt)
    s.push = (vf - before) / dt

    // turning: quick at low speed, limited by the tyres at high speed
    v = Math.abs(vf)
    const turn = Math.min(spec.steer * Math.min(1, v / 5), (SIDE_GRIP * spec.grip) / Math.max(v, 1))
    yaw = turn * s.steer * Math.sign(vf)
    let slip = s.vx * fz - s.vz * fx // sideways speed, + = toward the car's left
    const vx = fx * vf + fz * slip
    const vz = fz * vf - fx * slip
    s.h += yaw * dt
    fx = Math.sin(s.h)
    fz = Math.cos(s.h)
    vf = vx * fx + vz * fz
    slip = vx * fz - vz * fx
    // tyres pull the slide back in line; slidey cars take longer
    slip *= Math.exp(-(11 - spec.drift * 11) * dt)
    s.vx = fx * vf + fz * slip
    s.vz = fz * vf - fx * slip
  }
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
      if (out > 3) {
        s.hits++
        s.side = s.tail = 0 // a real knock ends the drift
      }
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