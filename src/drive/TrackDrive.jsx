import Barriers from './Barriers'
import { CheckpointGate } from './Opponents'
import PlayerCar from './PlayerCar'

/** Driving on any location's track (see each location's drive.js). fence = add the low white fence */
export default function TrackDrive({ track, mode, active, paused }) {
  return (
    <>
      {track.fence && <Barriers path={track.path} />}
      {track.modes.map((m, k) => m.rule.type === 'checkpoints' && <CheckpointGate key={k} track={track} rule={m.rule} />)}
      <PlayerCar track={track} mode={mode} active={active} paused={paused} />
    </>
  )
}
