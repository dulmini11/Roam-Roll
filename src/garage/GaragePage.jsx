import { playButton } from '../shared/uiSound'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import { useProgress } from '@react-three/drei'
import { CARS, CAR_CLASSES } from '../shared/cars'
import { openLocation } from '../locations/locations'
import { getSelectedCarId, setSelectedCarId } from '../shared/selectedCar'
import { carPrice, isCarOpen } from '../shared/carLocks'
import { totalScore } from '../shared/scores'
import LockChain from '../locations/LockChain'
import Showroom from './Showroom'
import '../landing/landing.css'
import './garage.css'

function Loading({ ready }) {
  const { active, progress } = useProgress()
  if (ready) return null
  return (
    <div className="car-loading gp-loading">
      <span className="spinner" />
      {active ? `Loading car… ${Math.round(progress)}%` : 'Getting the car ready…'}
    </div>
  )
}

/** Pick a car. With `locationId` the player is on the way to that location */
export default function GaragePage({ locationId }) {
  const place = openLocation(locationId)
  const garage = place ? `#/my-car/${place.id}` : '#/my-car'
  const [filter, setFilter] = useState('All')
  const list = useMemo(() => (filter === 'All' ? CARS : CARS.filter((c) => c.class === filter)), [filter])
  const [carId, setCarId] = useState(getSelectedCarId)
  const [selectedId, setSelected] = useState(getSelectedCarId)
  const [dir, setDir] = useState(1)
  const [ready, setReady] = useState(() => new Set()) // cars the player can already see
  // drag on the stage to spin the centre car (shared with the 3D scene, no re-renders)
  const spin = useRef({ delta: 0, vel: 0, dragging: false, x: 0 }).current
  const drag = {
    onPointerDown: (e) => {
      if (e.target.closest('button')) return
      spin.dragging = true
      spin.x = e.clientX
      spin.vel = 0
    },
    onPointerMove: (e) => {
      if (!spin.dragging) return
      const d = (e.clientX - spin.x) * 0.01
      spin.x = e.clientX
      spin.delta += d
      spin.vel = d * 0.6
    },
    onPointerUp: () => (spin.dragging = false),
    onPointerLeave: () => (spin.dragging = false),
  }

  // the car in the middle (falls back to the first in the list if the filter hid it)
  const index = Math.max(0, list.findIndex((c) => c.id === carId))
  const car = list[index]
  const wrap = (i) => (i + list.length) % list.length

  const goTo = (i, d) => {
    setDir(d)
    setCarId(list[wrap(i)].id)
  }
  const move = (step) => goTo(index + step, step)
  // picking a car takes you to it in your garage (colours, details)
  const locked = !isCarOpen(car)
  const select = () => {
    if (locked) return
    setSelectedCarId(car.id)
    setSelected(car.id)
    window.location.hash = garage
  }

  // keyboard: ← → to move, Enter to select
  useEffect(() => {
    const onKey = (e) => {
      const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key]
      if (step) {
        playButton('move')
        move(step)
      }
      if (e.key !== 'Enter' || e.target.closest?.('a, button')) return // Enter on a button presses that one
      playButton(locked ? 'locked' : 'go')
      select()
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

  // the spec card floats over the bottom of the 3D room: measure how much of the stage it covers,
  // so the camera can keep the car centred in the space above it
  const stageRef = useRef()
  const infoRef = useRef()
  const [inset, setInset] = useState(0)
  useLayoutEffect(() => {
    const measure = () => {
      const st = stageRef.current?.getBoundingClientRect()
      const info = infoRef.current?.getBoundingClientRect()
      if (!st || !info) return
      const overlap = info.left < st.right - 1 && info.top < st.bottom ? Math.max(0, st.bottom - info.top) : 0
      setInset(Math.round(overlap))
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(stageRef.current)
    ro.observe(infoRef.current)
    return () => ro.disconnect()
  }, [])

  const isSelected = selectedId === car.id
  const counts = useMemo(() => Object.fromEntries(CAR_CLASSES.map((k) => [k, CARS.filter((c) => c.class === k).length])), [])

  return (
    <div className="gp" style={{ '--glow': car.glow }}>
      <div className="gp-glow" aria-hidden="true" />

      <header className="gp-top">
        <a className="gp-home" href={place ? '#/play' : '#/'}>
          {place ? '← Locations' : '← Home'}
        </a>
        <div className="gp-title">
          <p className="eyebrow">{place ? `Driving in ${place.name}` : `The Garage · ${CARS.length} cars`}</p>
          <h1>Select your car</h1>
        </div>
        {place ? (
          <span />
        ) : (
          <a className="btn btn-primary gp-next" href="#/play">
            Choose location →
          </a>
        )}
      </header>

      <nav className="gp-filters" aria-label="Car class">
        {['All', ...CAR_CLASSES].map((k) => (
          <button key={k} className={filter === k ? 'on' : ''} onClick={() => setFilter(k)}>
            {k}
            <span>{k === 'All' ? CARS.length : counts[k]}</span>
          </button>
        ))}
      </nav>

      <div className={`gp-stage${locked ? ' has-lock' : ''}`} ref={stageRef} style={{ '--inset': `${inset}px` }} {...drag}>
        {isSelected && <span className="gp-badge">★ Your car</span>}
        <span className="gp-drag" aria-hidden="true">⟲ Drag to spin</span>
        <Canvas
          shadows
          dpr={[1, 1.5]}
          camera={{ fov: 30 }}
          gl={{ alpha: true, antialias: true }}
          onCreated={(s) => import.meta.env.DEV && (window.__garage = s)}
        >
          <Showroom visible={visible} dir={dir} glow={car.glow} spin={spin} inset={inset} readyIds={ready} onReady={(id) => setReady((s) => (s.has(id) ? s : new Set(s).add(id)))} />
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
        {locked && <LockChain />}
        <Loading ready={ready.has(car.id)} />
      </div>

      <section className="gp-info" ref={infoRef}>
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

        <div className="gp-specs" key={car.id}>
          {[
            [car.specs.top, 'km/h', 'Top speed'],
            [car.specs.power, 'hp', 'Power'],
            [car.specs.sprint, 's', '0–100 km/h'],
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

        {/* stats as glowing segment bars that fill in when the car changes */}
        <dl className="gp-stats" key={`s-${car.id}`}>
          {Object.entries(car.stats).map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>
                {Array.from({ length: 10 }, (_, i) => (
                  <i key={i} className={i < Math.round(v / 10) ? 'on' : ''} style={{ animationDelay: `${i * 35}ms` }} />
                ))}
              </dd>
              <b>{v}</b>
            </div>
          ))}
        </dl>

        {isSelected ? (
          <a className={`btn ${place ? 'btn-primary' : 'btn-ghost'} gp-select gp-open`} href={garage}>
            {place ? 'Use this car →' : 'Open my garage →'}
          </a>
        ) : locked ? (
          <button className="btn btn-ghost gp-select gp-locked" disabled>
            Score {carPrice(car).toLocaleString('en')} to open
            <small>Your total: {totalScore().toLocaleString('en')}</small>
          </button>
        ) : (
          <button className="btn btn-primary gp-select" onClick={select}>
            Select this car
          </button>
        )}
      </section>

    </div>
  )
}
