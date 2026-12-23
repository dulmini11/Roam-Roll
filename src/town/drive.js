import { makePath } from '../drive/path'
import { RULES } from '../locations/rules'
import { sampleCurve } from '../island/Circuit'
import { track as curve, ROAD_WIDTH } from './layout'
import { roadside } from './TownTrack'

const N = 700
const s = sampleCurve(curve, N, true, { bridges: false })
const side = roadside(s)

// Room up to the barriers, or the tyre walls outside the corners. On the inside of the tightest bend the
// barrier folds in towards the road, so its real distance is measured there.
const room = [1, -1].map((k) => {
  const out = Array.from({ length: N }, (_, i) => side.verge(i) + side.runoff(i, k) + (side.runoff(i, k) > 1 ? -0.3 : 0.5))
  for (let i = 0; i < N; i++) {
    const off = k * (side.verge(i) + side.runoff(i, k) + 0.6)
    const x = s.pts[i].x + s.sides[i].x * off
    const z = s.pts[i].z + s.sides[i].y * off
    for (let q = -30; q <= 30; q++) {
      const j = (i + q + N) % N
      out[j] = Math.min(out[j], Math.hypot(s.pts[j].x - x, s.pts[j].z - z) - 0.1)
    }
  }
  return out
})

// Driving on Downtown Speedway
export const track = {
  path: makePath(curve, {
    half: ROAD_WIDTH / 2,
    start: [0, 74],
    wall: (u, k) => room[k > 0 ? 0 : 1][Math.round(u * N) % N],
  }),
  ...RULES.town,
  lift: 0.08,
  pace: 0.8,
}
