import Barriers from './Barriers'
import PlayerCar from './PlayerCar'

/** Driving on any location's track (see each location's drive.js). fence = add the low white fence */
export default function TrackDrive({ track, active }) {
  return (
    <>
      {track.fence && <Barriers path={track.path} />}
      <PlayerCar track={track} active={active} />
    </>
  )
}
