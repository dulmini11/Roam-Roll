// share of the car's top speed at which each gear runs out: few and long, so the engine sings
// instead of changing gear every second; the last is never used up
const GEARS = [0.24, 0.43, 0.65, 0.88, 1.3]
const TOP = 7 // thousand rpm at a gear change
const LOW = 5.1 // … and just after it
const HOLD = 0.1 // it only changes down once clearly below the point where it changed up

/**
 * A gearbox that remembers its gear, so slowing a little for a corner doesn't make it change
 * back and forth. Returns shift(ratio, reverse) → { gear, rpm in thousands }.
 */
export function makeGearbox() {
  let g = 0
  return (ratio, reverse) => {
    if (reverse) return { gear: 'R', rpm: 1 + Math.min(1, ratio / 0.15) * 3 }
    while (g < GEARS.length - 1 && ratio > GEARS[g]) g++
    while (g > 0 && ratio < GEARS[g - 1] - HOLD) g--
    if (ratio < 0.004) return { gear: 'N', rpm: 0.9 }
    const start = g ? GEARS[g - 1] : 0
    const low = g ? LOW : 1.1
    return { gear: String(g + 1), rpm: Math.max(1.1, low + ((ratio - start) / (GEARS[g] - start)) * (TOP - low)) }
  }
}
