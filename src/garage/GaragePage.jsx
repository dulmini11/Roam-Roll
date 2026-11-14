import { useEffect, useMemo, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import { useProgress } from '@react-three/drei'
import { CARS, CAR_CLASSES } from '../shared/cars'
import { getSelectedCarId, setSelectedCarId } from '../shared/selectedCar'
import Showroom from './Showroom'
import '../landing/landing.css'
import './garage.css'

function Loading() {
  const { active, progress } = useProgress()
  if (!active) return null
  return (
    <div className="car-loading gp-loading">
      <span className="spinner" />
      Loading car… {Math.round(progress)}%
    </div>
  )
}

export default function GaragePage() {
  const [filter, setFilter] = useState('All')
  const list = useMemo(() => (filter === 'All' ? CARS : CARS.filter((c) => c.class === filter)), [filter])
  const [carId, setCarId] = useState(getSelectedCarId)
  const [selectedId, setSelected] = useState(getSelectedCarId)
  const [dir, setDir] = useState(1)

  // the car in the middle (falls back to the first in the list if the filter hid it)
  const index = Math.max(0, list.findIndex((c) => c.id === carId))
  const car = list[index]
  const wrap = (i) => (i + list.length) % list.length

  const goTo = (i, d) => {
    setDir(d)
    setCarId(list[wrap(i)].id)
  }
  const move = (step) => goTo(index + step, step)
  const select = () => {
    setSelectedCarId(car.id)
    setSelected(car.id)
  }

  // keyboard: ← → to move, Enter to select
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'ArrowLeft') move(-1)
      if (e.key === 'ArrowRight') move(1)
      if (e.key === 'Enter') select()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  // left, centre, right — without showing the same car twice when the list is short
  const visible = useMemo(() => {
    const seen = new Set()
    return [0, -1, 1]
      .map((offset) => ({ car: list[wrap(index + offset)], offset }))
      .filter(({ car: c }) => !seen.has(c.id) && seen.add(c.id))
  }, [list, index]) // eslint-disable-line react-hooks/exhaustive-deps

  const isSelected = selectedId === car.id
  const counts = useMemo(() => Object.fromEntries(CAR_CLASSES.map((k) => [k, CARS.filter((c) => c.class === k).length])), [])

  return (
    <div className="gp" style={{ '--glow': car.glow }}>
      <div className="gp-glow" aria-hidden="true" />

      <header className="gp-top">
        <a className="btn btn-ghost" href="#/">← Home</a>
        <div className="gp-title">
          <p className="eyebrow">The Garage · {CARS.length} cars</p>
          <h1>Select your car</h1>
        </div>
        <a className="btn btn-primary" href="#/play">
          Choose location →
        </a>
      </header>

      <nav className="gp-filters" aria-label="Car class">
        {['All', ...CAR_CLASSES].map((k) => (
          <button key={k} className={filter === k ? 'on' : ''} onClick={() => setFilter(k)}>
            {k}
            <span>{k === 'All' ? CARS.length : counts[k]}</span>
          </button>
        ))}
      </nav>

      <div className="gp-stage">
        {/* giant outlined name behind the cars */}
        <div className="gp-bigname" aria-hidden="true" key={car.id}>
          {car.name}
        </div>
        <Canvas
          shadows
          dpr={[1, 1.5]}
          camera={{ fov: 30 }}
          gl={{ alpha: true, antialias: true }}
          onCreated={(s) => import.meta.env.DEV && (window.__garage = s)}
        >
          <Showroom visible={visible} dir={dir} glow={car.glow} />
        </Canvas>

        {list.length > 1 && (
          <>
            <button className="gp-arrow left" aria-label="Previous car" onClick={() => move(-1)}>
              ‹
            </button>
            <button className="gp-arrow right" aria-label="Next car" onClick={() => move(1)}>
              ›
            </button>
          </>
        )}
        <Loading />
      </div>

      <section className="gp-info">
        <div className="gp-name">
          <span className="gp-count">
            <b className="gp-class">{car.class}</b>
            {String(index + 1).padStart(2, '0')} / {String(list.length).padStart(2, '0')}
          </span>
          <h2>{car.name}</h2>
          <p>
            {car.blurb}
            {car.heavy && <span className="heavy-note"> Big detailed model — may take a moment to load.</span>}
          </p>
        </div>

        <div className="gp-specs">
          <div>
            <b>{car.specs.top}</b>
            <span>km/h top</span>
          </div>
          <div>
            <b>{car.specs.power}</b>
            <span>hp</span>
          </div>
          <div>
            <b>{car.specs.sprint}s</b>
            <span>0–100</span>
          </div>
        </div>

        <dl className="stats gp-stats">
          {Object.entries(car.stats).map(([k, v]) => (
            <div key={k} className="stat">
              <dt>{k}</dt>
              <dd>
                <span style={{ width: `${v}%`, background: car.glow }} />
              </dd>
              <b>{v}</b>
            </div>
          ))}
        </dl>

        <button className={`btn ${isSelected ? 'btn-ghost' : 'btn-primary'} gp-select`} onClick={select} disabled={isSelected}>
          {isSelected ? '✓ Selected' : 'Select this car'}
        </button>
      </section>

      {/* every car in the current class — jump straight to one */}
      <div className="gp-strip" role="tablist">
        {list.map((c, i) => (
          <button
            key={c.id}
            role="tab"
            aria-selected={i === index}
            className={`${i === index ? 'on' : ''} ${selectedId === c.id ? 'chosen' : ''}`}
            style={{ '--c': c.glow }}
            onClick={() => i !== index && goTo(i, i > index ? 1 : -1)}
          >
            <i />
            {c.name}
          </button>
        ))}
      </div>
    </div>
  )
}
