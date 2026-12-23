import { makePath } from '../drive/path'
import { RULES } from '../locations/rules'
import { track as curve } from './layout'

const LENGTH = curve.getLength()

// Driving in Ocean Avenue: a wide city road, fenced off at the kerbs
export const track = {
  path: makePath(curve, {
    half: 11,
    // a scaffold stands at the kerb about 4.6 km into the lap
    wall: (u) => (Math.abs(u * LENGTH - 4600) < 22 ? 8.4 : 11.5),
  }),
  ...RULES.miami,
  lift: 0.05,
  pace: 1.15,
  fence: true,
}
