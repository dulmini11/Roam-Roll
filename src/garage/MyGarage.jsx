import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import { useProgress } from '@react-three/drei'
import { CARS } from '../shared/cars'
import { openLocation } from '../locations/locations'
import { preloadClip } from '../game/clips'
import RuleCards from '../locations/RuleCards'
import { RULES } from '../locations/rules'
import { getBest } from '../shared/scores'
import { getCarColor, getCarNumber, getSelectedCarId, setCarColor, setCarNumber } from '../shared/selectedCar'
import { driveSpecs } from '../shared/driving'
import GarageRoom from './GarageRoom'
import '../landing/landing.css'
import './mygarage.css'

// paint colours on offer (null = the car's own factory colour)
export const COLORS = [
  { name: 'Original', hex: null },
  { name: 'Rosso Red', hex: '#b3121b' },
  { name: 'Midnight Black', hex: '#0f1014' },
  { name: 'Pearl White', hex: '#e8e8ec' },
  { name: 'Racing Blue', hex: '#1747c9' },
  { name: 'Electric Purple', hex: '#6b2bd9' },
  { name: 'Acid Green', hex: '#71cf2b' },
  { name: 'Sunset Orange', hex: '#f0600f' },
  { name: 'Gunmetal', hex: '#4a4f57' },
  { name: 'Champagne Gold', hex: '#c7a14a' },
]

function Loading() {
  const { active, progress } = useProgress()
  if (!active) return null
  return (
    <div className="car-loading mg-loading">
      <span className="spinner" />
      Loading car… {Math.round(progress)}%
    </div>
  )
}

// thin HUD arcs with dots and ticks that frame the car (decoration only)
function HudArcs() {
  const pt = (a, r) => [500 + r * Math.cos((a * Math.PI) / 180), 500 + r * Math.sin((a * Math.PI) / 180)]
  const arc = (from, to, r) => {
    const [x1, y1] = pt(from, r)
    const [x2, y2] = pt(to, r)
    return `M${x1} ${y1} A${r} ${r} 0 0 1 ${x2} ${y2}`
  }
  const dots = []
  for (let a = 124; a <= 236; a += 8) dots.push(pt(a, 492))
  for (let a = -56; a <= 56; a += 8) dots.push(pt(a, 492))
  return (
    <svg className="mg-hud" viewBox="0 0 1000 1000" aria-hidden="true">
      {/* left and right arcs: an outer hairline, an inner brighter one */}
      <path d={arc(118, 242, 470)} />
      <path d={arc(-62, 62, 470)} />
      <path className="hi" d={arc(150, 210, 440)} />
      <path className="hi" d={arc(-30, 30, 440)} />
      {dots.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r="2.4" />
      ))}
      {/* short horizontal markers at the arcs' middles */}
      <path className="tick" d="M0 500 H30 M970 500 H1000" />
    </svg>
  )
}

/** "My Garage": the car you picked, parked in a warehouse — look around it and change its colour */
export default function MyGarage({ locationId, choosing }) {
  const place = openLocation(locationId) // set when the player is on the way to a location
  useEffect(() => {
    if (place) preloadClip(place.world)
  }, [place])
  const rules = choosing && place // last step before the race: pick a rule, with the garage still behind
  const best = rules && getBest(place.id)
  const car = CARS.find((c) => c.id === getSelectedCarId())
  const [color, setColor] = useState(() => getCarColor(car.id))
  const [spinning, setSpinning] = useState(false)
  const [number, setNumber] = useState(() => getCarNumber(car.id))
  const feel = driveSpecs(car).feel
  const index = Math.max(0, COLORS.findIndex((c) => c.hex === color))
  const current = COLORS[index]
  const words = car.name.split(' ')
  const last = words.pop()

  // keep the car centred in the space between the title block and the bottom controls
  const heroRef = useRef()
  const dockRef = useRef()
  const [cover, setCover] = useState({ top: 0, bottom: 0 })
  useLayoutEffect(() => {
    if (rules) return setCover({ top: 0, bottom: 0 })
    const measure = () => {
      const top = Math.round(heroRef.current.getBoundingClientRect().bottom)
      const dock = dockRef.current.getBoundingClientRect()
      const bottom = Math.round(window.innerHeight - dock.top)
      setCover((c) => (c.top === top && c.bottom === bottom ? c : { top, bottom }))
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(heroRef.current)
    ro.observe(dockRef.current)
    window.addEventListener('resize', measure)
    return () => {
      ro.disconnect()
      window.removeEventListener('resize', measure)
    }
  }, [!rules])

  const paint = (hex) => {
    setColor(hex)
    setCarColor(car.id, hex)
  }
  const step = (d) => paint(COLORS[(index + d + COLORS.length) % COLORS.length].hex)
  // racing number 1–99 (wraps round); null = no stickers
  const renumber = (n) => {
    setNumber(n)
    setCarNumber(car.id, n)
  }
  const stepNumber = (d) => renumber(number == null ? (d > 0 ? 1 : 99) : ((number - 1 + d + 99) % 99) + 1)

  return (
    <div className="mg" style={{ '--glow': car.glow, '--paint': color ?? car.glow }}>
      <div className="mg-view">
        <Canvas shadows dpr={[1, 1.5]} camera={{ fov: 32, position: [5.3, 1.55, 7.6] }} onCreated={(s) => import.meta.env.DEV && (window.__mygarage = s)}>
          <GarageRoom car={car} color={color} number={number} cover={cover} spinning={spinning || !!rules} />
        </Canvas>
        <Loading />
      </div>

      {!rules && <HudArcs />}

      <header className="mg-top">
        <a className="mg-back" href={rules ? `#/my-car/${place.id}` : place ? `#/garage/${place.id}` : '#/garage'}>
          {rules ? '← Garage' : '← Change car'}
        </a>
        {!rules && (
          <a className="btn btn-primary mg-drive" href={place ? `#/my-car/${place.id}/rule` : '#/play'}>
            {place ? 'Next →' : 'Drive →'}
          </a>
        )}
      </header>

      {rules && (
        <section className="mg-rules">
          <p>
            {place.name}
            {best && ` · Your best: ${best.score.toLocaleString('en')}`}
          </p>
          <h1>{RULES[place.id].modes.length > 1 ? 'Choose your challenge' : 'Your challenge'}</h1>
          <RuleCards {...RULES[place.id]} onPick={(k) => (window.location.hash = `#/play/${place.id}/${k}`)} />
        </section>
      )}

      {!rules && (
        <>
          {/* name and key numbers, centred over the car */}
          <section className="mg-hero" ref={heroRef}>
            <h1>
              {words.length > 0 && <>{words.join(' ')} </>}
              <em>{last}</em>
            </h1>
            <dl className="mg-strip">
              {[
                ['Top speed', car.specs.top, 'km/h'],
                ['Power', car.specs.power, 'hp'],
                ['0–100', car.specs.sprint, 's'],
                ['Class', car.class, ''],
              ].map(([label, v, unit]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>
                    {v}
                    {unit && <small>{unit}</small>}
                  </dd>
                </div>
              ))}
            </dl>
            <p className="mg-blurb">{car.blurb}</p>
          </section>

          {/* bottom: paint card and the 360° spin */}
          <div className="mg-dock" ref={dockRef}>
            {/* performance read-out down the left, like a HUD */}
            <aside className="mg-perf" aria-label="Performance">
              <p className="mg-label">
              Performance <span className={`mg-feel feel-${feel.toLowerCase()}`}>{feel}</span>
            </p>
              {Object.entries(car.stats).map(([k, v]) => (
                <div key={k} className="mg-perf-row">
                    <span>{k}</span>
                    <b>{v}</b>
                    <i>
                      <em style={{ width: `${v}%` }} />
                    </i>
                </div>
              ))}
            </aside>

            <section className="mg-paint" aria-label="Paint">
              {/* light sweep across the card each time the colour changes */}
              <span className="mg-sheen" key={current.name} aria-hidden="true" />
              <div className="mg-paint-now">
                <span className={`mg-orb${current.hex ? '' : ' original'}`} style={current.hex ? { '--c': current.hex } : undefined} aria-hidden="true" />
                <div>
                  <p className="mg-label">Paint · {String(index + 1).padStart(2, '0')}/{COLORS.length}</p>
                  <b key={current.name}>{current.name}</b>
                </div>
                <div className="mg-paint-arrows">
                  <button aria-label="Previous colour" onClick={() => step(-1)}>
                    ‹
                  </button>
                  <button aria-label="Next colour" onClick={() => step(1)}>
                    ›
                  </button>
                </div>
              </div>
              <div className="mg-swatches" role="radiogroup" aria-label="Paint colour">
                {COLORS.map((c) => (
                  <button
                    key={c.name}
                    role="radio"
                    aria-checked={c.hex === color}
                    aria-label={c.name}
                    title={c.name}
                    className={`mg-swatch${c.hex === color ? ' on' : ''}${c.hex ? '' : ' original'}`}
                    style={c.hex ? { '--c': c.hex } : undefined}
                    onClick={() => paint(c.hex)}
                  />
                ))}
              </div>
            </section>

            {/* racing number stickers on the doors */}
            <section className="mg-number" aria-label="Racing number">
              <span className={`mg-roundel${number == null ? ' empty' : ''}`} aria-hidden="true">
                {number ?? '#'}
              </span>
              <div>
                <p className="mg-label">Number</p>
                <div className="mg-number-ctrl">
                  <button aria-label="Lower number" onClick={() => stepNumber(-1)}>
                    ‹
                  </button>
                  <b>{number == null ? 'None' : String(number).padStart(2, '0')}</b>
                  <button aria-label="Higher number" onClick={() => stepNumber(1)}>
                    ›
                  </button>
                  {number != null && (
                    <button className="mg-number-off" aria-label="Remove number" onClick={() => renumber(null)}>
                      ✕
                    </button>
                  )}
                </div>
              </div>
            </section>

            <button className={`mg-spin${spinning ? ' on' : ''}`} onClick={() => setSpinning((s) => !s)} aria-pressed={spinning}>
              <span aria-hidden="true">⟲</span>
              360°
            </button>
          </div>
        </>
      )}
    </div>
  )
}
