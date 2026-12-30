import { useEffect, useState } from 'react'
import MusicButton from './MusicButton'
import SoundButton from './SoundButton'
import SpeedMeter from './SpeedMeter'
import { telemetry } from './telemetry'
import TrackMap from './TrackMap'
import './drive.css'

const HINTS_FOR = 8 // seconds into the race

/** Track map on the left, speed meter on the right, and the keys until the race is under way */
export default function DriveHud() {
  const [hints, setHints] = useState(true)
  useEffect(() => {
    const id = setInterval(() => setHints(!telemetry.race || telemetry.race.time < HINTS_FOR), 300)
    return () => clearInterval(id)
  }, [])

  return (
    <>
      <TrackMap />
      <SpeedMeter />
      <SoundButton />
      <MusicButton />
      <ul className={`drive-keys${hints ? '' : ' is-gone'}`}>
        <li><kbd>↑</kbd><kbd>↓</kbd> Go / brake</li>
        <li><kbd>←</kbd><kbd>→</kbd> Steer</li>
        <li><kbd>Space</kbd>+<kbd>←</kbd><kbd>→</kbd> Drift</li>
        <li><kbd>B</kbd> Look behind</li>
        <li><kbd>R</kbd> Back on the road</li>
        <li><kbd>M</kbd> Car sound</li>
        <li><kbd>N</kbd> Music</li>
        <li><kbd>Esc</kbd> Pause</li>
      </ul>
    </>
  )
}
