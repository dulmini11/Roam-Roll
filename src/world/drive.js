import { makePath } from '../drive/path'
import { RULES } from '../locations/rules'
import { roadCurve, ROAD_WIDTH } from './track'

// Driving in Maple Village: the fence stands just inside the street lamps, on the sandy verge
export const track = {
  path: makePath(roadCurve, { half: ROAD_WIDTH / 2, wall: ROAD_WIDTH / 2 + 1.35 }),
  ...RULES.village,
  lift: 0.06,
  pace: 0.6, // a short lap with tight corners
  fence: true,
}
