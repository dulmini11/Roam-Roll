import { useRef } from 'react'
import { telemetry } from './telemetry'
import { useGauge } from './useGauge'

const SIZE = 260
const C = SIZE / 2
const R = 112
const TOP_RPM = 8 // thousand
const RED_FROM = 6.8
const FROM = (130 * Math.PI) / 180 // where 0 sits, clockwise from the right
const SWEEP = (250 * Math.PI) / 180
const FONT = '"Barlow Condensed", "Arial Narrow", sans-serif'
const angle = (rpm) => FROM + (rpm / TOP_RPM) * SWEEP

// share of the car's top speed at which each gear runs out
const GEARS = [0.15, 0.27, 0.41, 0.56, 0.72, 0.88, 1.02]

/** Gear and engine speed for how fast the car is going: revs climb, then drop at every gear change */
export function engine(ratio, reverse) {
  if (reverse) return { gear: 'R', rpm: 1 + Math.min(1, ratio / 0.15) * 3 }
  if (ratio < 0.004) return { gear: 'N', rpm: 0.9 }
  const g = GEARS.findIndex((end) => ratio < end)
  const start = g ? GEARS[g - 1] : 0
  const low = g ? 4.3 : 1.2
  return { gear: String(g + 1), rpm: low + ((ratio - start) / (GEARS[g] - start)) * (7.3 - low) }
}

/** Rev counter with a needle, a red zone, the gear and the speed */
export default function SpeedMeter() {
  const needle = useRef(0)
  const canvas = useGauge(SIZE, (ctx, dt) => {
    const { gear, rpm } = engine(telemetry.ratio, telemetry.reverse)
    // blipping the throttle before the start makes the needle jump too
    const target = telemetry.race?.phase === 'countdown' && telemetry.gas ? 6.2 + Math.sin(performance.now() / 45) * 0.35 : rpm
    needle.current += (target - needle.current) * (1 - Math.exp(-14 * dt))
    const now = needle.current
    const hot = now > RED_FROM

    // smoked glass, darkest behind the numbers, so it reads over sand as well as night streets
    const glass = ctx.createRadialGradient(C, C, 20, C, C, R + 14)
    glass.addColorStop(0, 'rgba(8, 7, 14, 0.78)')
    glass.addColorStop(0.8, 'rgba(8, 7, 14, 0.58)')
    glass.addColorStop(1, 'rgba(8, 7, 14, 0.3)')
    ctx.fillStyle = glass
    ctx.beginPath()
    ctx.arc(C, C, R + 14, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.32)'
    ctx.lineWidth = 1.5
    ctx.stroke()

    // scale, with the part already reached lit up
    ctx.lineCap = 'butt'
    ctx.lineWidth = 7
    for (const [from, to, color] of [
      [0, RED_FROM, 'rgba(255, 255, 255, 0.16)'],
      [RED_FROM, TOP_RPM, 'rgba(255, 46, 71, 0.5)'],
    ]) {
      ctx.strokeStyle = color
      ctx.beginPath()
      ctx.arc(C, C, R, angle(from), angle(to))
      ctx.stroke()
    }
    ctx.strokeStyle = hot ? '#ff2e47' : telemetry.drifting ? '#ffb020' : '#fff'
    ctx.shadowColor = ctx.strokeStyle
    ctx.shadowBlur = 12
    ctx.beginPath()
    ctx.arc(C, C, R, angle(0), angle(now))
    ctx.stroke()
    ctx.shadowBlur = 0

    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    for (let k = 0; k <= TOP_RPM * 5; k++) {
      const v = k / 5
      const big = k % 5 === 0
      const a = angle(v)
      const x = Math.cos(a)
      const y = Math.sin(a)
      ctx.strokeStyle = v >= RED_FROM ? '#ff5a6e' : big ? '#fff' : 'rgba(255, 255, 255, 0.5)'
      ctx.lineWidth = big ? 2.6 : 1.2
      ctx.beginPath()
      ctx.moveTo(C + x * (R - 7), C + y * (R - 7))
      ctx.lineTo(C + x * (R - (big ? 19 : 13)), C + y * (R - (big ? 19 : 13)))
      ctx.stroke()
      if (big) {
        ctx.fillStyle = v >= RED_FROM ? '#ff5a6e' : '#fff'
        ctx.font = `italic 600 21px ${FONT}`
        ctx.fillText(v, C + x * (R - 32), C + y * (R - 32))
      }
    }

    // needle: a thin red blade that starts outside the middle, leaving room for the numbers
    const a = angle(now)
    ctx.save()
    ctx.translate(C, C)
    ctx.rotate(a)
    ctx.fillStyle = '#ff2e47'
    ctx.shadowColor = '#ff2e47'
    ctx.shadowBlur = 10
    ctx.beginPath()
    ctx.moveTo(52, -3.2)
    ctx.lineTo(R + 2, -0.9)
    ctx.lineTo(R + 2, 0.9)
    ctx.lineTo(52, 3.2)
    ctx.fill()
    ctx.restore()

    // gear, speed, unit
    ctx.fillStyle = hot ? '#ff5a6e' : '#fff'
    ctx.font = `italic 700 38px ${FONT}`
    ctx.fillText(gear, C, C - 36)
    ctx.fillStyle = '#fff'
    ctx.font = `italic 700 66px ${FONT}`
    ctx.fillText(Math.round(telemetry.kmh), C, C + 10)
    ctx.fillStyle = telemetry.drifting ? '#ffb020' : 'rgba(255, 255, 255, 0.72)'
    ctx.font = `italic 600 19px ${FONT}`
    ctx.fillText(telemetry.drifting ? 'DRIFT' : 'km/h', C, C + 48)
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)'
    ctx.font = `italic 600 14px ${FONT}`
    ctx.fillText('x1000 rpm', C, C + R - 14)
  })
  return <canvas ref={canvas} className="dial" role="img" aria-label="Speed meter" />
}
