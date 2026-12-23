import { makePath } from '../drive/path'
import { RULES } from '../locations/rules'
import { sampleCurve } from '../island/Circuit'
import { track as curve, ROAD_WIDTH } from './layout'
import { roadside } from './NightTrack'

const N = 900
const side = roadside(sampleCurve(curve, N, true, { bridges: false }))

// Driving in Neon Nights: between the concrete walls (tyre stacks stand against them at the corners)
export const track = {
  path: makePath(curve, {
    half: ROAD_WIDTH / 2,
    start: [40, 144],
    wall: (u) => {
      const i = Math.round(u * N) % N
      return side.wallAt(i) - (side.corner(i) ? 0.85 : 0.1)
    },
  }),
  ...RULES.night,
  lift: 0.08,
  pace: 0.8,
  shine: 0.95,
  lamps: true,
}
