import { useRef } from 'react'
import { gateAt } from './race'
import { telemetry } from './telemetry'
import { useGauge } from './useGauge'

const SIZE = 240
const C = SIZE / 2
const R = 108

// the road as one closed line, and how far the round map should see (small tracks are shown larger)
function trace(path) {
  const line = new Path2D()
  let x0 = Infinity
  let x1 = -Infinity
  let z0 = Infinity
  let z1 = -Infinity
  for (let i = 0; i < path.n; i += 4) {
    line.lineTo(path.x[i], path.z[i])
    x0 = Math.min(x0, path.x[i])
    x1 = Math.max(x1, path.x[i])
    z0 = Math.min(z0, path.z[i])
    z1 = Math.max(z1, path.z[i])
  }
  line.closePath()
  return { path, line, reach: Math.min(165, Math.max(85, Math.hypot(x1 - x0, z1 - z0) * 0.42)) }
}

/** Round map: the road turns with your car, which is the red dot in the middle */
export default function TrackMap() {
  const road = useRef(null)
  const canvas = useGauge(SIZE, (ctx) => {
    const { map, race } = telemetry
    if (!map || !race) return
    const { path, car } = map
    if (road.current?.path !== path) road.current = trace(path)
    const zoom = R / road.current.reach
    const sin = Math.sin(car.h) * zoom
    const cos = Math.cos(car.h) * zoom
    // straight ahead is up
    const at = (x, z) => [C - (x - car.x) * cos + (z - car.z) * sin, C - (x - car.x) * sin - (z - car.z) * cos]

    ctx.save()
    ctx.beginPath()
    ctx.arc(C, C, R, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(8, 7, 14, 0.62)'
    ctx.fill()
    ctx.clip()

    // faint light from the car, looking ahead
    const beam = ctx.createRadialGradient(C, C, 4, C, C, 78)
    beam.addColorStop(0, 'rgba(255, 255, 255, 0.24)')
    beam.addColorStop(1, 'rgba(255, 255, 255, 0)')
    ctx.fillStyle = beam
    ctx.beginPath()
    ctx.moveTo(C, C)
    ctx.arc(C, C, 78, -Math.PI / 2 - 0.42, -Math.PI / 2 + 0.42)
    ctx.fill()

    ctx.save()
    ctx.transform(-cos, -sin, sin, -cos, C + car.x * cos - car.z * sin, C + car.x * sin + car.z * cos)
    ctx.lineJoin = 'round'
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.55)'
    ctx.lineWidth = 12 / zoom
    ctx.stroke(road.current.line)
    ctx.strokeStyle = '#fff'
    ctx.lineWidth = 6.5 / zoom
    ctx.stroke(road.current.line)
    // start and finish line
    ctx.strokeStyle = '#ff2e47'
    ctx.lineWidth = 4 / zoom
    ctx.beginPath()
    const half = 10 / zoom
    ctx.moveTo(path.x[0] - path.tz[0] * half, path.z[0] + path.tx[0] * half)
    ctx.lineTo(path.x[0] + path.tz[0] * half, path.z[0] - path.tx[0] * half)
    ctx.stroke()
    ctx.restore()

    const dot = (x, y, r, color) => {
      ctx.beginPath()
      ctx.arc(x, y, r, 0, Math.PI * 2)
      ctx.fillStyle = color
      ctx.fill()
      ctx.lineWidth = 2
      ctx.strokeStyle = '#0b0912'
      ctx.stroke()
    }
    // the next checkpoint: a yellow ring, kept at the edge of the map while it's far away
    if (race.rule.type === 'checkpoints' && race.phase !== 'finished') {
      const i = Math.round(gateAt(race, path) / path.step) % path.n
      let [x, y] = at(path.x[i], path.z[i])
      const far = Math.hypot(x - C, y - C)
      if (far > R - 10) (x = C + ((x - C) / far) * (R - 10)), (y = C + ((y - C) / far) * (R - 10))
      ctx.beginPath()
      ctx.arc(x, y, 7, 0, Math.PI * 2)
      ctx.lineWidth = 3.5
      ctx.strokeStyle = '#ffc531'
      ctx.stroke()
    }
    const blink = Math.floor(performance.now() / 200) % 2 === 0
    for (const r of race.rivals) dot(...at(r.car.x, r.car.z), 5.5, r.hunt ? (blink ? '#ff2e47' : '#3f7bff') : '#ffc531')

    // you
    ctx.shadowColor = '#ff2e47'
    ctx.shadowBlur = 14
    dot(C, C, 6, '#ff2e47')
    ctx.shadowBlur = 0
    ctx.lineWidth = 2.5
    ctx.strokeStyle = '#fff'
    ctx.stroke()
    ctx.restore()

    // rim, with a small notch at the top for "ahead"
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)'
    ctx.lineWidth = 2.5
    ctx.beginPath()
    ctx.arc(C, C, R, 0, Math.PI * 2)
    ctx.stroke()
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)'
    ctx.lineWidth = 1.5
    ctx.beginPath()
    ctx.arc(C, C, R + 7, 0, Math.PI * 2)
    ctx.stroke()
    ctx.fillStyle = '#fff'
    ctx.beginPath()
    ctx.moveTo(C, C - R - 9)
    ctx.lineTo(C - 7, C - R + 4)
    ctx.lineTo(C + 7, C - R + 4)
    ctx.fill()
  })
  return <canvas ref={canvas} className="track-map" role="img" aria-label="Track map" />
}
