import { makePath } from '../drive/path'
import { RULES } from '../locations/rules'
import { CUT } from './MiniTrack'
import { track as curve, ROAD_WIDTH } from './layout'

// Driving on Mini Raceway: the table is toy sized, so the car is drawn 1.5 times bigger here.
// The clear walls and neon rails along the whole road are the barriers.
export const track = {
  path: makePath(curve, { half: ROAD_WIDTH / 2, wall: CUT - 0.1, start: [128, 20], scale: 1.5 }),
  ...RULES.mini,
  lift: 0.2,
  pace: 0.68,
  shine: 1.1,
  lamps: true,
  boxed: true,
}
