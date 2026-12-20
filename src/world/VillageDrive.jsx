import Barriers from '../drive/Barriers'
import PlayerCar from '../drive/PlayerCar'
import { makePath } from '../drive/path'
import { roadCurve, ROAD_WIDTH } from './track'

// Driving in Maple Village: the fence stands just inside the street lamps, on the sandy verge
const track = {
  path: makePath(roadCurve, { half: ROAD_WIDTH / 2, wall: ROAD_WIDTH / 2 + 1.35 }),
  lift: 0.06,
  pace: 0.6, // a short lap with tight corners
}

export default function VillageDrive({ active }) {
  return (
    <>
      <Barriers path={track.path} />
      <PlayerCar track={track} active={active} />
    </>
  )
}
