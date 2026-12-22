import { useEffect, useRef } from 'react'
import { telemetry } from './telemetry'
import './drive.css'

// the dial: a 240° arc
const R = 84
const ARC = (240 / 360) * 2 * Math.PI * R
const point = (deg, r) => [100 + r * Math.cos((deg * Math.PI) / 180), 100 + r * Math.sin((deg * Math.PI) / 180)]
const [ax, ay] = point(150, R)
const [bx, by] = point(30, R)
const PATH = `M${ax} ${ay} A${R} ${R} 0 1 1 ${bx} ${by}`

/** Speed meter and key hints. Updated straight on the page each frame, without re-rendering. */
export default function DriveHud({ car }) {
  const num = useRef()
  const arc = useRef()
  const dial = useRef()
  const unit = useRef()
  useEffect(() => {
    let id
    const draw = () => {
      num.current.textContent = Math.round(telemetry.kmh)
      arc.current.style.strokeDashoffset = ARC * (1 - telemetry.ratio)
      dial.current.classList.toggle('is-drift', telemetry.drifting)
      unit.current.textContent = telemetry.reverse ? 'Reverse' : 'km/h'
      id = requestAnimationFrame(draw)
    }
    draw()
    return () => cancelAnimationFrame(id)
  }, [])

  return (
    <>
      <div className="dial" ref={dial}>
        <svg viewBox="0 0 200 170" aria-hidden="true">
          <path className="dial-back" d={PATH} />
          <path className="dial-fill" ref={arc} d={PATH} strokeDasharray={`${ARC} ${ARC * 2}`} strokeDashoffset={ARC} />
        </svg>
        <div className="dial-text">
          <b ref={num}>0</b>
          <span ref={unit}>km/h</span>
        </div>
        <p>{car.name}</p>
      </div>
      <ul className="drive-keys">
        <li><kbd>↑</kbd><kbd>↓</kbd> Go / brake</li>
        <li><kbd>←</kbd><kbd>→</kbd> Steer</li>
        <li><kbd>Space</kbd> Drift</li>
        <li><kbd>B</kbd> Look behind</li>
        <li><kbd>R</kbd> Back on the road</li>
      </ul>
    </>
  )
}
