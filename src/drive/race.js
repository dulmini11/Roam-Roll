import { placeOnRoad, stepCar } from './physics'
import { bump, makeRival, stepRival } from './rivals'

/*
 * The race on any track: goal card, 3-2-1 start, laps, the location's own rule, and the score.
 * No three.js or React in it. The rules themselves are described in locations/rules.js.
 */
export const COUNTDOWN = 3
const START_AT = -9 // metres before the start line
const HIT_COST = 100
const MAX_HIT_COST = 3000
const CAUGHT = 5.2 // metres between the middles of the two cars
export const STAR_SCORES = [0, 7000, 8500] // points for 1, 2 and 3 stars; keeping the rule is worth the first

/** Driving every lap at par without touching a wall is worth 10,000 points; faster is worth more */
export function scoreRace({ laps, par }, time, hits) {
  const speedPoints = Math.round((10000 * par * laps) / time)
  const score = Math.max(500, speedPoints - Math.min(MAX_HIT_COST, hits * HIT_COST))
  return { score, speedPoints, hitPoints: speedPoints - score, stars: STAR_SCORES.filter((s) => score >= s).length }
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
    phase: brief ? 'brief' : 'countdown', // → 'countdown' → 'racing' → 'finished'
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
    hits: 0,
    topSpeed: 0, // km/h on the meter
    result: null,
  }
}

function finish(race, car, failed, path) {
  race.phase = 'finished'
  race.wrongWay = false
  const { time, bestLap, lap, gate, place, topSpeed } = race
  // the nearest other car: how many metres between it and the player
  const ahead = race.rivals.map((r) => r.driven)
  const nearest = race.rivals.length ? ahead.indexOf(Math.max(...ahead)) : null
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
    else return finish(race, car, null, path)
  }

  // the location's own rule
  if (rule.type === 'rivals') {
    race.place = 1 + race.rivals.filter((r) => r.driven > race.driven).length
    if (race.rivals.some((r) => r.driven >= race.laps * length)) finish(race, car, 'beaten', path)
  } else if (rule.type === 'police') {
    const cop = race.rivals[0].car
    const gap = race.driven - race.rivals[0].driven
    race.policeAway = Math.max(0, gap)
    // close enough, or level with you on the other side of the road
    if (gap < 2 || (gap < 20 && Math.hypot(cop.x - car.x, cop.z - car.z) < CAUGHT)) finish(race, car, 'caught', path)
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
