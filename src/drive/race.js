import { placeOnRoad, stepCar } from './physics'
import { locate, wallAt } from './path'
import { bump, makeRival, stepRival } from './rivals'

/*
 * The race on any track: goal card, 3-2-1 start, laps, the location's own rule, and the score.
 * No three.js or React in it. The rules themselves are described in locations/rules.js.
 */
export const COUNTDOWN = 3
const START_AT = -9 // metres before the start line
const HIT_COST = 100
const MAX_HIT_COST = 3000
const DRIFT_POINTS = 4 // for a second of a sideways metre per second
export const MAX_DRIFT = 1500 // most points drifting can add to a score
const CAUGHT = 5.2 // metres between the middles of the two cars
const PULL_UP = 1.7 // seconds the police car takes to stop beside you
const BUSTED = 2.8 // seconds until the results may open
export const STAR_SCORES = [0, 7000, 8500] // points for 1, 2 and 3 stars; keeping the rule is worth the first

/** Driving every lap at par without touching a wall is worth 10,000 points; faster is worth more */
export function scoreRace({ laps, par, drift = 0 }, time, hits) {
  const speedPoints = Math.round((10000 * par * laps) / time)
  const base = Math.max(500, speedPoints - Math.min(MAX_HIT_COST, hits * HIT_COST))
  const driftPoints = Math.min(MAX_DRIFT, Math.round(drift))
  const score = base + driftPoints // stars are for speed and clean driving only
  return { score, speedPoints, hitPoints: speedPoints - base, driftPoints, stars: STAR_SCORES.filter((s) => base >= s).length }
}

/** Puts the player on the start line and sets up a new race by the track's chosen mode. `brief`: wait while the player chooses */
export function makeRace(track, car, spec, mode = 0, brief = false) {
  const { path, laps, par } = track
  const { rule } = track.modes[mode]
  const start = (Math.round(START_AT / path.step) + path.n) % path.n
  const grid = rule.type === 'rivals'
  placeOnRoad(car, path, start, grid ? -1 : 0)
  car.hits = 0
  const rivals = grid
    ? rule.cars.map((id, k) => ({ id, ...makeRival(path, spec, { startAt: START_AT - Math.floor((k + 1) / 2) * 8, lane: k % 2 ? -1 : 1, skill: rule.skill[k] }) }))
    : rule.type === 'police'
      ? [{ ...makeRival(path, spec, { startAt: START_AT - 38, wait: 2.5, skill: rule.skill, hunt: true }) }]
      : []
  return {
    laps,
    par,
    mode,
    rule,
    rivals,
    phase: brief ? 'brief' : 'countdown', // → 'countdown' → 'racing' → ('busted' →) 'finished'
    stop: null, // how the police car pulls up beside a caught player
    clock: COUNTDOWN,
    time: 0,
    lap: 1,
    lapTime: 0,
    bestLap: null,
    driven: START_AT, // metres along the road since the start line; driving backwards takes them off again
    at: car.spot.i,
    backwards: 0, // seconds spent driving the wrong way
    wrongWay: false,
    timeLeft: rule.type === 'time' ? rule.limit : rule.type === 'checkpoints' ? rule.first : null,
    gate: 1, // next checkpoint, counted over the whole race
    place: 1,
    policeAway: null, // metres to the police car
    drift: 0, // points from finished drifts
    run: 0, // points of the drift going on now
    lost: 0, // drifts ended by a wall
    hits: 0,
    topSpeed: 0, // km/h on the meter
    result: null,
  }
}

// Caught: the police car pulls up right beside the player, on the side with more road
function startStop(race, car, path) {
  const cop = race.rivals[0].car
  const fx = Math.sin(car.h)
  const fz = Math.cos(car.h)
  const dx = cop.x - car.x
  const dz = cop.z - car.z
  const { i, d, nx, nz } = car.spot
  const side = fz * nx - fx * nz > 0 ? -1 : 1 // 1 = the player's left
  const room = wallAt(path, i, -nx, -nz) + d
  race.phase = 'busted'
  race.wrongWay = false
  race.policeAway = 0
  race.stop = {
    t: 0,
    ahead: dx * fx + dz * fz,
    left: dx * fz - dz * fx,
    turn: Math.atan2(Math.sin(cop.h - car.h), Math.cos(cop.h - car.h)),
    // no room beside the car: nose right behind its bumper instead
    to: room > 3.6 ? { ahead: 0.7, left: 2.35 * side, turn: -0.1 * side } : { ahead: -4.5, left: 0, turn: 0 },
  }
}

const ease = (k) => k * k * (3 - 2 * k)
function pullUp(race, car, path, dt) {
  const s = race.stop
  const r = race.rivals[0]
  const cop = r.car
  s.t += dt
  const k = Math.min(1, s.t / PULL_UP)
  const mix = (a, b, e) => a + (b - a) * e
  const ahead = mix(s.ahead, s.to.ahead, ease(k))
  const left = mix(s.left, s.to.left, ease(Math.min(1, k * 2))) // moves out first, then draws level
  const fx = Math.sin(car.h)
  const fz = Math.cos(car.h)
  const x = car.x + fx * ahead + fz * left
  const z = car.z + fz * ahead - fx * left
  cop.speed = Math.hypot(x - cop.x, z - cop.z) / dt
  cop.x = x
  cop.z = z
  cop.h = car.h + mix(s.turn, s.to.turn, ease(k))
  cop.vx = cop.vz = cop.steer = 0
  locate(path, x, z, cop.spot.i, cop.spot)
  r.at = cop.spot.i
  r.driven = race.driven
  if (s.t >= BUSTED) finish(race, car, 'caught', path)
}

function finish(race, car, failed, path) {
  race.drift += race.run
  race.run = 0
  race.phase = 'finished'
  race.wrongWay = false
  const { time, bestLap, lap, gate, place, topSpeed } = race
  // the other car to show in the results: the first one home, or else the one furthest along
  const ahead = race.rivals.map((r) => r.driven)
  const home = race.rivals.filter((r) => r.end).sort((a, b) => a.end - b.end)[0]
  const nearest = home ? race.rivals.indexOf(home) : race.rivals.length ? ahead.indexOf(Math.max(...ahead)) : null
  race.result = {
    failed,
    time,
    bestLap,
    lap,
    gate,
    place,
    topSpeed,
    nearest,
    gap: nearest == null ? null : Math.abs(race.driven - ahead[nearest]),
    done: Math.min(1, Math.max(0, race.driven / (race.laps * path.length))),
    hits: car.hits,
    ...(failed ? { score: 0, stars: 0 } : scoreRace(race, time, car.hits)),
  }
}

/** Call once after every physics step */
export function stepRace(race, car, track, dt) {
  const { path, pace } = track
  if (race.phase === 'countdown') {
    race.clock -= dt
    if (race.clock <= 0) race.phase = 'racing'
    return
  }
  if (race.phase === 'brief') return
  if (race.phase === 'busted') return pullUp(race, car, path, dt)
  if (race.stop) return // caught: both cars stay where they stopped
  for (const r of race.rivals) {
    if (r.hunt && race.phase === 'finished') stepCar(r.car, { gas: 0, brake: r.car.speed > 0.4 ? 1 : 0, steer: 0, drift: false }, r.spec, path, pace, dt)
    else stepRival(r, path, pace, race.driven, dt)
    if (!r.hunt) bump(car, r.car, path)
  }
  for (let a = 0; a < race.rivals.length; a++)
    for (let b = a + 1; b < race.rivals.length; b++) bump(race.rivals[a].car, race.rivals[b].car, path)
  if (race.phase !== 'racing') return
  race.time += dt
  race.lapTime += dt
  for (const r of race.rivals) if (!r.hunt && !r.end && r.driven >= race.laps * path.length) r.end = race.time // finished
  // drift points: kept when the car straightens, lost when it hits something
  if (car.hits > race.hits) {
    if (race.run > 20) race.lost++
    race.run = 0
  } else if (car.side && !race.wrongWay) race.run += Math.abs(car.slip) * DRIFT_POINTS * dt
  else if (race.run) {
    if (race.run > 20) race.drift += race.run
    race.run = 0
  }
  race.hits = car.hits

  const { n, step, length } = path
  const { rule } = race
  let moved = car.spot.i - race.at
  if (moved > n / 2) moved -= n
  if (moved < -n / 2) moved += n
  race.at = car.spot.i
  race.driven += moved * step

  const along = car.vx * path.tx[car.spot.i] + car.vz * path.tz[car.spot.i]
  race.backwards = along < -2 ? race.backwards + dt : 0
  race.wrongWay = race.backwards > 0.8

  if (race.driven >= race.lap * length) {
    race.bestLap = Math.min(race.bestLap ?? Infinity, race.lapTime)
    race.lapTime = 0
    if (race.lap < race.laps) race.lap++
    else return finish(race, car, race.rivals.some((r) => r.end) ? 'beaten' : null, path)
  }

  // the location's own rule
  if (rule.type === 'rivals') {
    // the player may finish behind them, but once every other car is home the race is over
    race.place = 1 + race.rivals.filter((r) => r.end || r.driven > race.driven).length
    if (race.rivals.every((r) => r.end)) finish(race, car, 'beaten', path)
  } else if (rule.type === 'police') {
    const cop = race.rivals[0].car
    const gap = race.driven - race.rivals[0].driven
    race.policeAway = Math.max(0, gap)
    // close enough, or level with you on the other side of the road
    if (gap < 2 || (gap < 20 && Math.hypot(cop.x - car.x, cop.z - car.z) < CAUGHT)) startStop(race, car, path)
  } else if (rule.type === 'damage') {
    if (car.hits >= rule.hits) finish(race, car, 'wrecked', path)
  } else {
    if (rule.type === 'checkpoints' && race.driven >= gateAt(race, path)) {
      race.gate++
      race.timeLeft += rule.more
    }
    race.timeLeft -= dt
    if (race.timeLeft <= 0) finish(race, car, 'late', path)
  }
}

/** Metres into the race of the next checkpoint */
export const gateAt = (race, path) => (race.gate * path.length) / race.rule.count

/** 83.456 → "1:23.4" */
export function clockText(s) {
  const t = Math.max(0, Math.floor(s * 10))
  return `${Math.floor(t / 600)}:${String(Math.floor(t / 10) % 60).padStart(2, '0')}.${t % 10}`
}
