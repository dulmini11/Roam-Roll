import { CARS } from './cars'
import { totalScore } from './scores'

// The first cars are free; each one after that needs this many more points in total.
// The last car needs 44,000: about 2 stars in each of the six locations.
const FREE = 4
const STEP = 4000

/** Total score that opens this car (0 = free) */
export const carPrice = (car) => Math.max(0, CARS.indexOf(car) - FREE + 1) * STEP

// dev only: ?demo and ?open open everything
const unlocked = import.meta.env.DEV && /[?&](demo|open)\b/.test(window.location.search)

export const isCarOpen = (car) => unlocked || totalScore() >= carPrice(car)
