import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import { PerformanceMonitor } from '@react-three/drei'
import { LOCATIONS, lockText, openLocation } from '../locations/locations'
import { RULES } from '../locations/rules'
import { clipUrl } from './clips'
import DriveHud from '../drive/DriveHud'
import RaceHud from '../drive/RaceHud'
import PauseMenu from '../drive/PauseMenu'
import { prepareWorld } from './openWorld'
import { WORLDS as FILES } from './worlds'
import './game.css'

const each = (make) => Object.fromEntries(Object.entries(FILES).map(([name, files]) => [name, make(files)]))
const WORLDS = each((f) => lazy(f.world))
// The player's car on each location's track; drive.js in every location describes its road and barriers
const DRIVES = each((f) =>
  lazy(async () => {
    const [{ default: TrackDrive }, { track }] = await Promise.all([import('../drive/TrackDrive'), f.drive()])
    return { default: (props) => <TrackDrive track={track} {...props} /> }
  })
)

// dev-only demo lap (never part of the production build)
const DemoLap = import.meta.env.DEV ? lazy(() => import('./DemoLap')) : null

// sits next to the world inside Suspense, so it only mounts once the world is ready
function WorldReady({ onReady }) {
  useEffect(() => void onReady(), [])
  return null
}

const CLIP_WAIT = 2500 // ms the location waits for its video to start; after that it loads anyway

// full-screen loading card until the location's models have arrived, then fades away
function LoadingScreen({ name, world, prepare, onLeave, onClip }) {
  const [src] = useState(() => clipUrl(world))
  useEffect(() => {
    const t = setTimeout(onClip, CLIP_WAIT)
    return () => clearTimeout(t)
  }, [])
  const [pct, setPct] = useState(0)
  const [done, setDone] = useState(false)
  const [leaving, setLeaving] = useState(false)
  useEffect(() => {
    if (!leaving) return
    onLeave()
    const t = setTimeout(() => setDone(true), 450) // fade out, then remove
    return () => clearTimeout(t)
  }, [leaving])
  useEffect(() => {
    let here = true
    prepare(() => here, (share) => here && setPct((p) => Math.max(p, Math.round(share * 100)))).then(() => here && setLeaving(true))
    return () => void (here = false)
  }, [])
  if (done) return null
  return (
    <div className={`game-loading${leaving ? ' is-done' : ''}`}>
      {/* a short flight through this location plays behind the progress; the location's files wait for it to start */}
      <video
        className="game-loading-video"
        src={src}
        onPlaying={onClip}
        onError={onClip}
        autoPlay
        muted
        loop
        playsInline
        preload="auto"
      />
      <p>Loading</p>
      <b>{name}</b>
      <div className="game-loading-bar">
        <div><i style={{ transform: `translateX(${pct - 100}%)` }} /></div>
      </div>
      <span>{pct}%</span>
    </div>
  )
}

// the sharpness this computer managed last time, so the next race starts smooth
const LEAST = 0.6
const SHARP_KEY = 'roam-roll-sharp'
const lastSharp = () => Math.min(1, Math.max(LEAST, Number(localStorage.getItem(SHARP_KEY)) || 1))
const keepSharp = (k) => {
  localStorage.setItem(SHARP_KEY, k.toFixed(2))
  return k
}

export default function Game({ locationId, mode }) {
  const location = openLocation(locationId)
  const picked = RULES[locationId]?.modes[mode] ? Number(mode) : null // the rule chosen in the garage
  const World = location && WORLDS[location.world]
  const readyId = useRef(null)
  const [clipId, setClipId] = useState(null) // the location's files start loading once its video plays
  const [startedId, setStartedId] = useState(null) // the car can move once the loading screen goes
  // while driving, picture sharpness follows the computer: lower if it can't keep up, higher if it can
  const [sharp, setSharp] = useState(lastSharp)
  const store = useRef(null)
  const [paused, setPaused] = useState(false)
  useEffect(() => setPaused(false), [locationId])

  if (!World) {
    const closed = LOCATIONS.find((l) => l.id === locationId)
    return (
      <div className="game-missing">
        <p>{closed?.available ? `${closed.name} is locked. ${lockText(closed)}.` : "That location isn't open yet."}</p>
        <a className="btn btn-primary" href="#/play">Choose a location</a>
      </div>
    )
  }

  const view = location.view
  // dev only: ?demo drives a car round the track with a chase camera (for filming the loading clips)
  const demo = import.meta.env.DEV && new URLSearchParams(window.location.search).has('demo')
  const Drive = demo ? null : DRIVES[location.world]
  const started = startedId === location.id

  return (
    <div className="game-screen" style={{ background: view.sky }}>
      <Canvas
        key={location.id}
        shadows
        gl={{ antialias: !location.glow }} // glow draws into its own picture first, so smoothing the canvas is wasted work
        frameloop={Drive && !started ? 'never' : paused ? 'demand' : 'always'} // see prepareWorld; paused = one still picture
        dpr={Drive ? Math.min(window.devicePixelRatio, 1.5) * sharp : [1, 1.5]}
        camera={{ position: view.camera, fov: 45, near: 0.5, far: view.far }}
        onCreated={(state) => {
          store.current = state
          if (import.meta.env.DEV) window.__r3f = state
        }}
      >
        {clipId === location.id && <Suspense fallback={null}>
          <World />
          {Drive && started && !paused && (
            <PerformanceMonitor
              factor={(lastSharp() - LEAST) / (1 - LEAST)}
              iterations={6}
              step={0.34}
              bounds={() => [45, 56]}
              flipflops={6}
              onChange={({ factor }) => setSharp(keepSharp(LEAST + factor * (1 - LEAST)))}
              onFallback={() => setSharp((k) => keepSharp(Math.min(k, 0.7)))}
            />
          )}
          {Drive && <Drive mode={picked} active={started} paused={paused} />}
          <WorldReady key={location.id} onReady={() => (readyId.current = location.id)} />
          {demo && <DemoLap world={location.world} />}
        </Suspense>}
      </Canvas>

      <div className={`game-top${Drive && started ? ' is-racing' : ''}`}>
        <a className="game-back" href="#/play" aria-label="Back to locations">← <span>Locations</span></a>
        <div className="game-place">
          <span>Location {location.number}</span>
          <b>{location.name}</b>
        </div>
      </div>
      {Drive && started && (
        <>
          <DriveHud />
          <RaceHud location={location} picked={picked} />
          <PauseMenu location={location} paused={paused} setPaused={setPaused} />
        </>
      )}
      <LoadingScreen key={`load-${location.id}`} name={location.name} world={location.world} prepare={(alive, onStep) => prepareWorld({ onStep, getState: () => store.current, isReady: () => readyId.current === location.id, alive })} onLeave={() => setStartedId(location.id)} onClip={() => setClipId(location.id)} />
    </div>
  )
}
