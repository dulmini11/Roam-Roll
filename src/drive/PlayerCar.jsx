import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import CarModel from '../shared/CarModel'
import { CARS } from '../shared/cars'
import { driveSpecs } from '../shared/driving'
import { getCarColor, getCarNumber, getSelectedCarId } from '../shared/selectedCar'
import { useDriveKeys } from './controls'
import { locate, wallAt } from './path'
import { makeCar, placeOnRoad, stepCar } from './physics'
import { telemetry } from './telemetry'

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
 * track: { path, lift, pace } — path from makePath, lift = road surface above the path, pace = speed scale,
 * shine = how strongly the car reflects light (lower at night), lamps = headlights on,
 * boxed = keep the camera between the barriers too (for tunnels and high walls)
 */
export default function PlayerCar({ track, active }) {
  const { path, lift = 0, pace = 1, shine = 1, lamps = false, boxed = false } = track
  const car = useMemo(() => CARS.find((c) => c.id === getSelectedCarId()), [])
  const spec = useMemo(() => driveSpecs(car), [car])
  const keys = useDriveKeys()
  const camera = useThree((s) => s.camera)
  const state = useMemo(() => makeCar(path), [path])
  const body = useRef()
  const lean = useRef()
  const cam = useRef({ h: state.h, dist: 7, slope: 0, shake: 0, left: 0, spot: {} }).current
  const shadow = useBlobShadow()
  useReflections(body, shine)

  useLayoutEffect(() => {
    body.current.traverse((o) => o.isMesh && (o.castShadow = false))
  })
  useEffect(() => {
    if (import.meta.env.DEV) window.__drive = { state, spec, path, pace, keys, cam }
    return () => Object.assign(telemetry, { kmh: 0, ratio: 0, drifting: false, reverse: false })
  }, [])

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.1)
    const k = keys.current
    if (k.reset) {
      k.reset = false
      if (active) {
        placeOnRoad(state, path, state.spot.i)
        cam.h = state.h
      }
    }
    const input = {
      gas: active && k.gas ? 1 : 0,
      brake: active && k.brake ? 1 : 0,
      steer: active ? (k.left ? 1 : 0) - (k.right ? 1 : 0) : 0,
      drift: !!(active && k.drift),
    }
    let impact = 0
    for (cam.left += dt; cam.left >= STEP; cam.left -= STEP) {
      stepCar(state, input, spec, path, pace, STEP)
      impact = Math.max(impact, state.impact)
    }

    const top = spec.maxSpeed * pace
    const ratio = Math.min(1, Math.abs(state.speed) / top)
    telemetry.ratio = ratio
    telemetry.kmh = ratio * car.specs.top // the meter shows the car's real-world speed
    telemetry.drifting = Math.abs(state.slip) > 2.6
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

    // chase camera: swings round a little late, and pulls back and widens with speed
    const turn = Math.atan2(Math.sin(state.h - cam.h), Math.cos(state.h - cam.h))
    cam.h += turn * (1 - Math.exp(-5.5 * dt))
    cam.dist = damp(cam.dist, 6.6 + ratio * 1.3, 3, dt)
    cam.shake = damp(Math.max(cam.shake, Math.min(0.22, impact * 0.02)), 0, 7, dt)
    const sx = Math.sin(cam.h)
    const sz = Math.cos(cam.h)
    const jolt = (Math.random() - 0.5) * cam.shake
    let cx = state.x - sx * cam.dist
    let cz = state.z - sz * cam.dist
    if (boxed) {
      const at = locate(path, cx, cz, i, cam.spot)
      const over = at.d - wallAt(path, at.i, at.nx, at.nz) + 0.4
      if (over > 0) (cx -= at.nx * over), (cz -= at.nz * over)
    }
    camera.position.set((cx + jolt) * S, ground + (2.7 - cam.slope * cam.dist * 0.85 + jolt) * S, cz * S)
    camera.lookAt((state.x + sx * 5) * S, ground + (0.9 + cam.slope * 4) * S, (state.z + sz * 5) * S)
    const fov = 58 + ratio * 14
    if (Math.abs(camera.fov - fov) > 0.05) {
      camera.fov = damp(camera.fov, fov, 4, dt)
      camera.updateProjectionMatrix()
    }
  })

  return (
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
          />
        </group>
      </group>
    </group>
  )
}
