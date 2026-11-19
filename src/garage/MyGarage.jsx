import { useLayoutEffect, useRef, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import { useProgress } from '@react-three/drei'
import { CARS } from '../shared/cars'
import { getCarColor, getSelectedCarId, setCarColor } from '../shared/selectedCar'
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

/** "My Garage": the car you picked, parked in a workshop — look around it and change its colour */
export default function MyGarage() {
  const car = CARS.find((c) => c.id === getSelectedCarId())
  const [color, setColor] = useState(() => getCarColor(car.id))
  const current = COLORS.find((c) => c.hex === color) ?? COLORS[0]

  // how much of the screen the details panel covers (right side on wide screens, bottom sheet on phones),
  // so the 3D view can keep the car in the open space
  const panelRef = useRef()
  const [cover, setCover] = useState({ side: 0, bottom: 0 })
  useLayoutEffect(() => {
    const measure = () => {
      const r = panelRef.current.getBoundingClientRect()
      const sheet = r.left < window.innerWidth * 0.25
      const next = sheet ? { side: 0, bottom: Math.round(window.innerHeight - r.top) } : { side: Math.round(window.innerWidth - r.left), bottom: 0 }
      setCover((c) => (c.side === next.side && c.bottom === next.bottom ? c : next))
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(panelRef.current)
    window.addEventListener('resize', measure)
    return () => {
      ro.disconnect()
      window.removeEventListener('resize', measure)
    }
  }, [])

  const paint = (hex) => {
    setColor(hex)
    setCarColor(car.id, hex)
  }

  return (
    <div className="mg" style={{ '--glow': car.glow, '--paint': color ?? car.glow }}>
      <div className="mg-view">
        <Canvas shadows dpr={[1, 1.5]} camera={{ fov: 32, position: [5.2, 1.6, 6.6] }} onCreated={(s) => import.meta.env.DEV && (window.__mygarage = s)}>
          <GarageRoom car={car} color={color} cover={cover} />
        </Canvas>
        <Loading />
      </div>

      <header className="mg-top">
        <a className="mg-back" href="#/garage">
          ← Change car
        </a>
        <div className="mg-title">
          <p className="eyebrow">My garage</p>
        </div>
        <a className="btn btn-primary mg-drive" href="#/play">
          Drive →
        </a>
      </header>

      <aside className="mg-panel" ref={panelRef}>
        <div className="mg-head">
          <span className="mg-class">{car.class}</span>
          <h1>{car.name}</h1>
          <p className="mg-blurb">{car.blurb}</p>
        </div>

        <div className="mg-paint">
          <p>
            Colour <b>{current.name}</b>
          </p>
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
        </div>

        <div className="mg-specs">
          {[
            [car.specs.top, 'km/h', 'Top speed'],
            [car.specs.power, 'hp', 'Power'],
            [car.specs.sprint, 's', '0–100'],
          ].map(([v, unit, label]) => (
            <div key={label}>
              <b>
                {v}
                <small>{unit}</small>
              </b>
              <span>{label}</span>
            </div>
          ))}
        </div>

        <dl className="mg-stats">
          {Object.entries(car.stats).map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>
                <i style={{ width: `${v}%` }} />
              </dd>
              <b>{v}</b>
            </div>
          ))}
        </dl>
      </aside>

      <p className="mg-hint" aria-hidden="true">
        Drag to look around · scroll to zoom
      </p>
    </div>
  )
}
