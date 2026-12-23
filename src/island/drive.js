import { makePath } from '../drive/path'
import { RULES } from '../locations/rules'
import { roadside, sampleCurve } from './Circuit'
import { circuit, ROAD_WIDTH } from './layout'

const N = 1000
const side = roadside(sampleCurve(circuit, N, true))

// Driving on Island Circuit: up to the barriers and tyre walls, bridge walls on the high parts
export const track = {
  path: makePath(circuit, {
    half: ROAD_WIDTH / 2,
    start: [60, -64],
    wall: (u, k) => {
      const i = Math.round(u * N) % N
      if (side.onBridge(i)) return side.verge(i) - 0.1
      if (side.pitSide(i, k)) return ROAD_WIDTH / 2 + 1.1
      const sand = side.runoff(i, k)
      return side.verge(i) + sand + (sand > 1 ? -0.3 : 0.5) // tyres stand in front of the barrier in corners
    },
  }),
  ...RULES.island,
  lift: 0.08,
  pace: 0.8,
}
