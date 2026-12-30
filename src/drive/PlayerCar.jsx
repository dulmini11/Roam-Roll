import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import CarModel from '../shared/CarModel'
import { CARS } from '../shared/cars'
import { driveSpecs } from '../shared/driving'
import { rollWheels } from '../shared/wheels'
import { getCarColor, getCarNumber, getSelectedCarId } from '../shared/selectedCar'
import { useDriveKeys } from './controls'
import { locate, wallAt } from './path'
import Opponents, { pickRivals } from './Opponents'
import { makeCar, placeOnRoad, stepCar } from './physics'
import { makeGearbox } from './gearbox'
import { takePortrait } from './portrait'
import { makeRace, stepRace } from './race'
import { startMusic } from './music'
import { prepareSound, startSound } from './sound'
import { telemetry } from './telemetry'
import TyreEffects from './TyreEffects'

const STEP = 1 / 120
const damp = THREE.MathUtils.damp
const LENGTH = 4.1

// soft dark patch under the car (the world's own shadows are drawn once, so a moving car can't use them)
function useBlobShadow() {
  return useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 64
    c.height = 128
    const ctx = c.getContext('2d')
    ctx.filter = 'blur(9px)'
    ctx.fillStyle = '#000'
    ctx.fillRect(14, 16, 36, 96)
    return new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, opacity: 0.62, depthWrite: false, toneMapped: false })
  }, [])
}

// Something bright for the paint, glass and chrome to reflect: without it metallic cars look almost
// black outdoors. Only the car gets it, and it's removed again since the Garage shares these materials.
function useReflections(group, strength) {
  const gl = useThree((s) => s.gl)
  useLayoutEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl)
    const env = pmrem.fromScene(new RoomEnvironment(), 0.04)
    const changed = new Map()
    group.current.traverse((o) => {
      if (!o.isMesh) return
      for (const m of [o.material].flat())
        if (m.isMeshStandardMaterial && !changed.has(m)) {
          changed.set(m, [m.envMap, m.envMapIntensity])
          m.envMap = env.texture
          m.envMapIntensity = strength
          m.needsUpdate = true
        }
    })
    return () => {
      for (const [m, [map, intensity]] of changed) {
        m.envMap = map
        m.envMapIntensity = intensity
        m.needsUpdate = true
      }
      env.dispose()
      pmrem.dispose()
    }
  }, [gl]) // eslint-disable-line react-hooks/exhaustive-deps
}

// the nearest other car, for the sound: how far, and on which side of the camera
function nearest(race, car, heading, pace) {
  let best = null
  for (const r of race.rivals) {
    const dx = r.car.x - car.x
    const dz = r.car.z - car.z
    const away = Math.hypot(dx, dz)
    if (!best || away < best.away)
      best = { away, side: (dz * Math.sin(heading) - dx * Math.cos(heading)) / Math.max(away, 1), ratio: Math.min(1, Math.abs(r.car.speed) / (r.spec.maxSpeed * pace)), police: !!r.hunt }
  }
  return best
}

// headlights: one wide, soft light that falls on the road, walls and kerbs ahead
function Headlights({ scale }) {
  const light = useRef()
  const target = useRef()
  useLayoutEffect(() => {
    light.current.target = target.current
  }, [])
  return (
    <>
      <spotLight ref={light} position={[0, 1.5, 1.9]} color="#fff1da" intensity={26} decay={0.9} distance={60 * scale} angle={0.62} penumbra={1} />
      <group ref={target} position={[0, -0.8, 17]} />
    </>
  )
}

/**
 * The player's chosen car (with its paint and number) on a track, and the camera behind it.
 * mode = number of the chosen rule, or null to choose here before the start
 * track: { path, laps, par, modes, lift, pace } — path from makePath, lift = road surface above the path, pace = speed scale,
 * shine = how strongly the car reflects light (lower at night), lamps = headlights on,
 * boxed = keep the camera between the barriers too (for tunnels and high walls)
 */
export default function PlayerCar({ track, mode, active, paused }) {
  const { path, lift = 0, pace = 1, shine = 1, lamps = false, boxed = false } = track
  const car = useMemo(() => CARS.find((c) => c.id === getSelectedCarId()), [])
  const spec = useMemo(() => driveSpecs(car), [car])
  const keys = useDriveKeys()
  const camera = useThree((s) => s.camera)
  const state = useMemo(() => makeCar(), [])
  const race = useRef(null)
  race.current ??= makeRace(track, state, spec, mode ?? 0, mode == null) // places the car on the start line
  // every mode's cars are ready from the start, so nothing has to load after choosing
  const rivals = useMemo(() => track.modes.map((m) => pickRivals(m.rule, car.id)), [track, car])
  const rivalGroups = useMemo(() => track.modes.map(() => ({ current: [] })), [track])
  const all = useRef()
  const body = useRef()
  const lean = useRef()
  const cam = useRef({ h: state.h, dist: 7, slope: 0, shake: 0, left: 0, orbit: 0, spot: {} }).current
  const tyres = useRef(null)
  const shadow = useBlobShadow()
  useReflections(all, shine)
  const sound = useRef(null)
  const music = useRef(null)
  const gearbox = useMemo(makeGearbox, [car])
  useEffect(() => void prepareSound(car.class), [car])
  useEffect(() => {
    if (!active) return
    sound.current = startSound(car.class)
    music.current = startMusic()
    return () => {
      sound.current?.stop()
      sound.current = null
      music.current?.stop()
      music.current = null
    }
  }, [active, car])
  useEffect(() => {
    sound.current?.hush(paused)
    music.current?.hush(paused)
  }, [paused])

  useLayoutEffect(() => {
    body.current.traverse((o) => o.isMesh && (o.castShadow = false))
  })
  useEffect(() => {
    if (import.meta.env.DEV) window.__drive = { state, spec, path, pace, keys, cam, race }
    telemetry.race = race.current
    telemetry.map = { path, car: state }
    telemetry.restart = telemetry.choose = false
    telemetry.go = null
    return () => Object.assign(telemetry, { kmh: 0, ratio: 0, drifting: false, reverse: false, race: null, map: null, gas: false })
  }, [])

  useFrame((three, delta) => {
    if (paused) return
    const dt = Math.min(delta, 0.1)
    const k = keys.current
    if (telemetry.restart || telemetry.choose || telemetry.go != null) {
      telemetry.race = race.current = makeRace(track, state, spec, telemetry.go ?? race.current.mode, telemetry.choose)
      telemetry.restart = telemetry.choose = false
      telemetry.go = null
      cam.h = state.h
    }
    const racing = active && race.current.phase === 'racing'
    const busted = !!race.current.stop
    const finished = busted || race.current.phase === 'finished'
    if (k.reset) {
      k.reset = false
      if (racing) {
        placeOnRoad(state, path, state.spot.i)
        cam.h = state.h
      }
    }
    const input = {
      gas: racing && k.gas ? 1 : 0,
      brake: racing && k.brake ? 1 : finished && state.speed > 0.5 ? (busted ? 1 : 0.7) : 0, // rolls to a stop after the finish
      steer: racing || finished ? (k.left ? 1 : 0) - (k.right ? 1 : 0) : 0,
      drift: !!(racing && k.drift),
    }
    let impact = 0
    for (cam.left += dt; cam.left >= STEP; cam.left -= STEP) {
      stepCar(state, input, spec, path, pace, STEP)
      if (active) stepRace(race.current, state, track, STEP)
      impact = Math.max(impact, state.impact)
    }

    const top = spec.maxSpeed * pace
    const ratio = Math.min(1, Math.abs(state.speed) / top)
    telemetry.ratio = ratio
    telemetry.gas = !!k.gas
    telemetry.kmh = ratio * car.specs.top // the meter shows the car's real-world speed
    if (racing) race.current.topSpeed = Math.max(race.current.topSpeed, telemetry.kmh)
    telemetry.drifting = !!state.side || Math.abs(state.slip) > 2.6
    telemetry.reverse = state.speed < -0.3

    // from here on in scene units: `S` of them to a car metre
    const S = path.scale
    const ground = state.spot.y * S + lift
    const i = state.spot.i
    const uphill = path.slope[i] * Math.sign(Math.sin(state.h) * path.tx[i] + Math.cos(state.h) * path.tz[i])
    cam.slope = damp(cam.slope, uphill, 6, dt)
    body.current.position.set(state.x * S, ground, state.z * S)
    body.current.rotation.set(-Math.atan(cam.slope), state.h, 0, 'YXZ')
    // the body leans out of corners, squats under power and dips under braking
    lean.current.rotation.z = damp(lean.current.rotation.z, THREE.MathUtils.clamp(state.yaw * state.speed * 0.0028, -0.05, 0.05), 8, dt)
    lean.current.rotation.x = damp(lean.current.rotation.x, THREE.MathUtils.clamp(-state.push * 0.0016, -0.022, 0.03), 7, dt)
    rollWheels(lean.current, state.speed, state.side ? THREE.MathUtils.clamp(-state.tail * 1.6, -1, 1) : state.steer, dt) // front wheels point down the road in a drift
    tyres.current?.(state, ground, cam.slope, dt)

    // (all of them while loading, so the graphics card has them ready)
    rivalGroups.forEach(({ current }, m) => current.forEach((g) => g && (g.visible = !active || m === race.current.mode)))
    race.current.rivals.forEach(({ car: r }, n) => {
      const g = rivalGroups[race.current.mode].current[n]
      if (!g) return
      g.position.set(r.x * S, r.spot.y * S + lift, r.z * S)
      g.rotation.set(-Math.atan(path.slope[r.spot.i]), r.h, 0, 'YXZ')
      rollWheels(g, r.speed, r.steer, dt)
    })
    Object.assign(telemetry, gearbox(ratio, telemetry.reverse))
    sound.current?.update({ ratio, turning: telemetry, gas: !!k.gas, brake: !!k.brake, slip: state.slip, speed: state.speed, impact, phase: race.current.phase, clock: race.current.clock, near: nearest(race.current, state, cam.h, pace) }, dt)

    // pictures for the results, once the car is on the other side of the line
    const { result } = race.current
    if (result && !result.photo) {
      const effects = three.internal.priority > 0
      result.photo = takePortrait(three, lean.current, body.current, S, effects)
      const g = result.nearest != null && rivalGroups[race.current.mode].current[result.nearest]
      if (g) result.rival = { name: rivals[race.current.mode][result.nearest].name ?? 'Police', photo: takePortrait(three, g.children[1], g, S, effects) }
    }

    // chase camera: swings round a little late, and pulls back and widens with speed
    const facing = state.h - state.tail * 0.7 // in a drift it looks where the car is going, so you see its side
    const turn = Math.atan2(Math.sin(facing - cam.h), Math.cos(facing - cam.h))
    cam.h += turn * (1 - Math.exp(-5.5 * dt))
    cam.dist = damp(cam.dist, busted ? 8.4 : 6.6 + ratio * 1.3, 3, dt) // room for the police car too
    cam.shake = damp(Math.max(cam.shake, Math.min(0.22, impact * 0.02)), 0, 7, dt)
    // from the front while the goal card shows (so you see who's behind you) and when looking back with B
    cam.orbit = race.current.phase === 'brief' ? Math.PI - 0.45 : damp(cam.orbit > 1.6 && !k.back ? 1.6 : cam.orbit, 0, 7, dt)
    const from = k.back && race.current.phase !== 'brief' ? cam.h + Math.PI : cam.h + cam.orbit
    const sx = Math.sin(from)
    const sz = Math.cos(from)
    const jolt = (Math.random() - 0.5) * cam.shake
    let cx = state.x - sx * cam.dist
    let cz = state.z - sz * cam.dist
    if (boxed) {
      const at = locate(path, cx, cz, i, cam.spot)
      const over = at.d - wallAt(path, at.i, at.nx, at.nz) + 0.4
      if (over > 0) (cx -= at.nx * over), (cz -= at.nz * over)
    }
    camera.position.set((cx + jolt) * S, ground + (2.7 - cam.slope * cam.dist * 0.85 + jolt) * S, cz * S)
    camera.lookAt((state.x + sx * 5) * S, ground + ((race.current.phase === 'brief' ? -0.9 : 0.9) + cam.slope * 4) * S, (state.z + sz * 5) * S)
    const fov = 58 + ratio * 14
    if (Math.abs(camera.fov - fov) > 0.05) {
      camera.fov = damp(camera.fov, fov, 4, dt)
      camera.updateProjectionMatrix()
    }
  })

  return (
    <group ref={all}>
      <TyreEffects run={tyres} S={path.scale} night={lamps} />
      {track.modes.map((m, k) => (
        <Opponents key={k} cars={rivals[k]} police={m.rule.type === 'police'} refs={rivalGroups[k]} shadow={shadow} scale={path.scale} />
      ))}
      <group ref={body} scale={path.scale}>
        <mesh material={shadow} position-y={0.05} rotation-x={-Math.PI / 2} renderOrder={1}>
          <planeGeometry args={[3, 5.7]} />
        </mesh>
        {lamps && <Headlights scale={path.scale} />}
        <group ref={lean}>
          {/* models are normalised nose-along-X; `flip` ones face the other way */}
          <group position-y={0.02} rotation-y={-Math.PI / 2 + (car.flip ? Math.PI : 0)}>
            <CarModel
              url={car.model}
              length={LENGTH}
              paint={car.paint}
              hide={car.hide}
              body={car.body}
              color={getCarColor(car.id)}
              number={getCarNumber(car.id)}
              numberAt={car.flip ? 0.12 : -0.12}
              wheels={car.id}
              flip={car.flip}
              merge
            />
          </group>
        </group>
      </group>
    </group>
  )
}
