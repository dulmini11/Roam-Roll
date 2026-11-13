import { Suspense, useEffect, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { ContactShadows, Environment, Lightformer, useProgress } from '@react-three/drei'
import * as THREE from 'three'
import CarModel from '../shared/CarModel'
import { CARS } from '../shared/cars'
import { getSelectedCarId, setSelectedCarId } from '../shared/selectedCar'
import '../landing/landing.css'
import './garage.css'

const SPACING = 6.2 // distance between cars on the turntable row
const SIDE_SCALE = 0.62 // side cars are smaller than the centre one

const wrap = (i) => (i + CARS.length) % CARS.length

/**
 * One car on the row. It slides to its slot (-1 left, 0 centre, 1 right) when the row moves,
 * the centre car turns slowly, side cars face inward.
 */
function Slot({ car, offset, enterFrom }) {
  const ref = useRef()
  const first = useRef(true)

  useFrame((_, dt) => {
    const g = ref.current
    if (first.current) {
      // new cars slide in from just outside the screen on the side we're moving toward
      g.position.x = enterFrom * SPACING * 2
      g.scale.setScalar(SIDE_SCALE * 0.6)
      first.current = false
    }
    const k = 1 - Math.pow(0.001, dt) // smooth, frame-rate independent
    const targetScale = offset === 0 ? 1 : SIDE_SCALE
    g.position.x += (offset * SPACING - g.position.x) * k
    g.position.z += ((offset === 0 ? 0.6 : -1.4) - g.position.z) * k
    g.scale.setScalar(g.scale.x + (targetScale - g.scale.x) * k)
    if (offset === 0) g.rotation.y += dt * 0.35
    else {
      // turn the short way round toward the side angle (the centre car may have spun many times)
      const target = -offset * 0.6 + Math.PI * 0.25
      const diff = Math.atan2(Math.sin(target - g.rotation.y), Math.cos(target - g.rotation.y))
      g.rotation.y += diff * k
    }
  })

  return (
    <group ref={ref}>
      <Suspense fallback={null}>
        <CarModel url={car.model} paint={car.paint} hide={car.hide} />
      </Suspense>
    </group>
  )
}

// glowing ring under the centre car, coloured per car
function CentreRing({ color }) {
  const mat = useRef()
  const target = new THREE.Color(color)
  useFrame((_, dt) => mat.current.color.lerp(target, 1 - Math.pow(0.01, dt)))
  return (
    <mesh rotation-x={-Math.PI / 2} position={[0, 0.01, 0.6]}>
      <ringGeometry args={[3.1, 3.18, 96]} />
      <meshBasicMaterial ref={mat} color={color} toneMapped={false} />
    </mesh>
  )
}

// keep all three cars in view on narrow screens
function FitCamera() {
  const { camera, size } = useThree()
  useEffect(() => {
    const k = Math.max(1, 1.9 / (size.width / size.height))
    camera.position.set(0, 3.4 * k, 13 * k)
    camera.lookAt(0, 0.9, 0)
  }, [camera, size.width, size.height])
  return null
}

function Loading() {
  const { active, progress } = useProgress()
  if (!active) return null
  return (
    <div className="car-loading gp-loading">
      <span className="spinner" />
      Loading cars… {Math.round(progress)}%
    </div>
  )
}

export default function GaragePage() {
  const [index, setIndex] = useState(() => CARS.findIndex((c) => c.id === getSelectedCarId()))
  const [selectedId, setSelected] = useState(getSelectedCarId)
  const [dir, setDir] = useState(1)
  const car = CARS[index]

  const move = (step) => {
    setDir(step)
    setIndex((i) => wrap(i + step))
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

  const select = () => {
    setSelectedCarId(car.id)
    setSelected(car.id)
  }

  // the three cars on screen: left, centre, right
  const visible = [-1, 0, 1].map((offset) => ({ car: CARS[wrap(index + offset)], offset }))
  const isSelected = selectedId === car.id

  return (
    <div className="gp" style={{ '--glow': car.glow }}>
      <div className="gp-glow" aria-hidden="true" />

      <header className="gp-top">
        <a className="btn btn-ghost" href="#/">← Home</a>
        <div className="gp-title">
          <p className="eyebrow">The Garage</p>
          <h1>Select your car</h1>
        </div>
        <a className="btn btn-primary" href="#/play">
          Choose location →
        </a>
      </header>

      <div className="gp-stage">
        <Canvas shadows dpr={[1, 1.5]} camera={{ fov: 30 }} gl={{ alpha: true, antialias: true }}>
          <FitCamera />
          <ambientLight intensity={0.25} />
          <spotLight position={[0, 10, 4]} angle={0.4} penumbra={1} intensity={140} castShadow />
          <pointLight position={[-7, 1.5, 2]} color="#ff2e4d" intensity={60} />
          <pointLight position={[7, 1.5, 2]} color="#8b5cf6" intensity={60} />

          {visible.map(({ car: c, offset }) => (
            <Slot key={c.id} car={c} offset={offset} enterFrom={dir} />
          ))}

          <Suspense fallback={null}>
            <Environment resolution={256} frames={1}>
              <Lightformer form="rect" intensity={3} color="#ffffff" position={[0, 6, 0]} rotation-x={Math.PI / 2} scale={[10, 3, 1]} />
              <Lightformer form="rect" intensity={5} color="#ff2e4d" position={[-8, 1.5, 0]} rotation-y={Math.PI / 2} scale={[14, 1.2, 1]} />
              <Lightformer form="rect" intensity={5} color="#8b5cf6" position={[8, 1.5, 0]} rotation-y={-Math.PI / 2} scale={[14, 1.2, 1]} />
            </Environment>
          </Suspense>
          <ContactShadows position={[0, 0, 0]} opacity={0.8} scale={30} blur={2.4} far={3} />
          <CentreRing color={car.glow} />
        </Canvas>

        <button className="gp-arrow left" aria-label="Previous car" onClick={() => move(-1)}>
          ‹
        </button>
        <button className="gp-arrow right" aria-label="Next car" onClick={() => move(1)}>
          ›
        </button>
        <Loading />
      </div>

      <section className="gp-info">
        <div className="gp-name">
          <span className="gp-count">
            {String(index + 1).padStart(2, '0')} / {String(CARS.length).padStart(2, '0')}
          </span>
          <h2>{car.name}</h2>
          <p>
            {car.blurb}
            {car.heavy && <span className="heavy-note"> Big detailed model — may take a moment to load.</span>}
          </p>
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

      <div className="gp-dots" aria-hidden="true">
        {CARS.map((c, i) => (
          <i key={c.id} className={i === index ? 'on' : ''} />
        ))}
      </div>
    </div>
  )
}
