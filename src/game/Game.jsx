import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import { PerformanceMonitor, useProgress } from '@react-three/drei'
import { LOCATIONS, lockText, openLocation } from '../locations/locations'
import { RULES } from '../locations/rules'
import { clipUrl } from './clips'
import DriveHud from '../drive/DriveHud'
import RaceHud from '../drive/RaceHud'
import { isPending } from '../shared/Pending'
import './game.css'

// Each location's world is its own chunk, downloaded only when opened
const WORLDS = {
  village: lazy(() => import('../world/Village')),
  island: lazy(() => import('../island/Island')),
  town: lazy(() => import('../town/Town')),
  night: lazy(() => import('../night/NightCity')),
  mini: lazy(() => import('../mini/MiniRaceway')),
  miami: lazy(() => import('../miami/Miami')),
}

// The player's car on each location's track; drive.js in every location describes its road and barriers
const drive = (load) =>
  lazy(async () => {
    const [{ default: TrackDrive }, { track }] = await Promise.all([import('../drive/TrackDrive'), load()])
    return { default: (props) => <TrackDrive track={track} {...props} /> }
  })
const DRIVES = {
  village: drive(() => import('../world/drive')),
  mini: drive(() => import('../mini/drive')),
  island: drive(() => import('../island/drive')),
  town: drive(() => import('../town/drive')),
  night: drive(() => import('../night/drive')),
  miami: drive(() => import('../miami/drive')),
}

// dev-only demo lap (never part of the production build)
const DemoLap = import.meta.env.DEV ? lazy(() => import('./DemoLap')) : null

// sits next to the world inside Suspense, so it only mounts once the world is ready
function WorldReady({ onReady }) {
  useEffect(() => onReady(), [])
  return null
}

// Draws the whole world once, even what's behind the camera, so every model is already on the graphics
// card. Otherwise each one causes a short freeze the first time it's driven past.
function warmUp({ gl, scene, advance }) {
  const culled = []
  scene.traverse((o) => {
    if (o.frustumCulled) {
      o.frustumCulled = false
      culled.push(o)
    }
  })
  gl.shadowMap.needsUpdate = true // a shadow frame also brings back copies hidden by CulledParts
  advance(performance.now())
  // reading a pixel waits for the graphics card to really finish, while the loading screen still shows
  const ctx = gl.getContext()
  ctx.readPixels(0, 0, 1, 1, ctx.RGBA, ctx.UNSIGNED_BYTE, new Uint8Array(4))
  for (const o of culled) o.frustumCulled = true
}

// Downloaded models still take a moment to be built and added. True once nothing new has appeared
// since the last check (and the world has been warmed up).
function useSettled(store) {
  const seen = useRef({ count: -1, same: 0 }).current
  return () => {
    let count = 0
    store.current.scene.traverse(() => count++)
    seen.same = count === seen.count ? seen.same + 1 : 0
    seen.count = count
    if (isPending() || seen.same < 1) return false
    warmUp(store.current)
    return true
  }
}

const CLIP_WAIT = 2500 // ms the location waits for its video to start; after that it loads anyway

// full-screen loading card until the location's models have arrived, then fades away
function LoadingScreen({ name, world, ready, beforeLeave, onLeave, onClip }) {
  const [src] = useState(() => clipUrl(world))
  useEffect(() => {
    const t = setTimeout(onClip, CLIP_WAIT)
    return () => clearTimeout(t)
  }, [])
  const { active, progress } = useProgress()
  const [done, setDone] = useState(false)
  const [started, setStarted] = useState(false)
  const [leaving, setLeaving] = useState(false)
  useEffect(() => {
    if (!leaving) return
    onLeave()
    const t = setTimeout(() => setDone(true), 450) // fade out, then remove
    return () => clearTimeout(t)
  }, [leaving])
  useEffect(() => {
    if (active) setStarted(true)
    // `ready` covers models that were already loaded on an earlier visit: nothing downloads then
    if ((started || ready) && !active) {
      // models arrive in waves: only finish once nothing has loaded for a moment
      let t
      const tryLeave = () => {
        if (beforeLeave()) setLeaving(true)
        else t = setTimeout(tryLeave, 500)
      }
      t = setTimeout(tryLeave, 1500)
      return () => clearTimeout(t)
    }
  }, [active, started, ready])
  if (done) return null
  const pct = leaving ? 100 : Math.round(started ? progress : 0)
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
        <i style={{ width: `${pct}%` }} />
      </div>
      <span>{pct}%</span>
    </div>
  )
}

export default function Game({ locationId, mode }) {
  const location = openLocation(locationId)
  const picked = RULES[locationId]?.modes[mode] ? Number(mode) : null // the rule chosen in the garage
  const World = location && WORLDS[location.world]
  const [readyId, setReadyId] = useState(null)
  const [clipId, setClipId] = useState(null) // the location's files start loading once its video plays
  const [startedId, setStartedId] = useState(null) // the car can move once the loading screen goes
  // while driving, picture sharpness follows the computer: lower if it can't keep up, higher if it can
  const [sharp, setSharp] = useState(1)
  const store = useRef(null)
  const settled = useSettled(store)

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
        dpr={Drive ? Math.min(window.devicePixelRatio, 1.5) * sharp : [1, 1.5]}
        camera={{ position: view.camera, fov: 45, near: 0.5, far: view.far }}
        onCreated={(state) => {
          store.current = state
          if (import.meta.env.DEV) window.__r3f = state
        }}
      >
        {clipId === location.id && <Suspense fallback={null}>
          <World />
          {Drive && started && (
            <PerformanceMonitor
              factor={1}
              step={0.15}
              bounds={() => [45, 56]}
              flipflops={4}
              onChange={({ factor }) => setSharp(0.6 + factor * 0.4)}
              onFallback={() => setSharp(0.7)}
            />
          )}
          {Drive && <Drive mode={picked} active={started} />}
          <WorldReady key={location.id} onReady={() => setReadyId(location.id)} />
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
        </>
      )}
      <LoadingScreen key={`load-${location.id}`} name={location.name} world={location.world} ready={readyId === location.id} beforeLeave={() => !Drive || settled()} onLeave={() => setStartedId(location.id)} onClip={() => setClipId(location.id)} />
    </div>
  )
}
