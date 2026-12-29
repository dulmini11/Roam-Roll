import { makePath } from '../drive/path'
import { RULES } from '../locations/rules'
import { track as curve } from './layout'

// Driving in Ocean Avenue: a wide city road, fenced off at the kerbs
export const track = {
  path: makePath(curve, { half: 11, wall: 11.5 }),
  ...RULES.miami,
  lift: 0.05,
  pace: 1.15,
  fence: true,
}
