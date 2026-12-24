import { CARS } from './cars'
import { getBest } from './scores'

// Every race the player has finished, summed up and remembered in this browser:
// { locations: { [id]: { races, wins, time, lap } }, cars: { [id]: races } }
const KEY = 'roam-roll-progress'

function read() {
  let saved
  try {
    saved = JSON.parse(localStorage.getItem(KEY))
  } catch {
    /* storage blocked or damaged: start empty */
  }
  return { locations: saved?.locations ?? {}, cars: saved?.cars ?? {} }
}

const faster = (a, b) => (a == null ? b ?? null : b == null ? a : Math.min(a, b))

/** Call once when a race ends, won or lost */
export function recordRace(locationId, carId, { failed, time, bestLap }) {
  const all = read()
  const old = all.locations[locationId] ?? { races: 0, wins: 0, time: null, lap: null }
  all.locations[locationId] = {
    races: old.races + 1,
    wins: old.wins + (failed ? 0 : 1),
    time: failed ? old.time : faster(old.time, time), // only a completed race has a full time
    lap: faster(old.lap, bestLap),
  }
  all.cars[carId] = (all.cars[carId] ?? 0) + 1
  try {
    localStorage.setItem(KEY, JSON.stringify(all))
  } catch {
    /* storage blocked: the race just won't be remembered */
  }
}

/** One location: { score, stars, time, lap, races, wins, passed } */
export function locationProgress(id) {
  const best = getBest(id)
  const past = read().locations[id]
  return {
    score: best?.score ?? 0,
    stars: best?.stars ?? 0,
    // wins from before races were counted still have the times of their best score
    time: faster(past?.time, best?.time),
    lap: faster(past?.lap, best?.bestLap),
    races: Math.max(past?.races ?? 0, best ? 1 : 0),
    wins: Math.max(past?.wins ?? 0, best ? 1 : 0),
    passed: !!best,
  }
}

/** The car raced most often: { car, races }, or null before the first race */
export function favouriteCar() {
  const { cars } = read()
  let top = null
  for (const car of CARS) if (cars[car.id] > (top?.races ?? 0)) top = { car, races: cars[car.id] }
  return top
}
