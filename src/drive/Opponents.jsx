import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import CarModel from '../shared/CarModel'
import { CARS } from '../shared/cars'
import { telemetry } from './telemetry'

const LENGTH = 4.1
const COLORS = ['#d8262f', '#e9e9ec', '#1f5fd0']
/*
 * "1996 McLaren F1 LM - Patrol" by Ddiaz Design on Sketchfab, CC BY-NC-SA 4.0 (non-commercial use only)
 * https://sketchfab.com/3d-models/1996-mclaren-f1-lm-patrol-fd1ec456a4b04d3c84a1cb065f52d8c1
 * public/models/cars/patrol.glb is a lighter copy with the lamps split into lamp_left and lamp_right.
 */
const POLICE = { id: 'police', model: '/models/cars/patrol.glb' }
const byId = (id) => CARS.find((c) => c.id === id)

/** The models for a race's other cars. Never the player's own model, so they're easy to tell apart. */
export function pickRivals(rule, playerId) {
  if (rule.type === 'police') return [POLICE]
  if (rule.type !== 'rivals') return []
  return rule.cars.map((id) => byId(id === playerId ? 'gt-bruiser' : id))
}

function softGlow() {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const ctx = c.getContext('2d')
  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 64)
  g.addColorStop(0, '#fff')
  g.addColorStop(0.35, '#777')
  g.addColorStop(1, '#000')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 128, 128)
  return new THREE.CanvasTexture(c)
}

const LAMPS = ['lamp_left', 'lamp_right']

/**
 * The car's own lamps flash red, left and right in turn, each with a flare that shows from far
 * away, plus a red glow on the road (a real light would slow the whole city).
 */
function PoliceLights({ car }) {
  const flares = useRef([])
  const glow = useRef()
  const soft = useMemo(softGlow, [])
  const lamps = useMemo(() => LAMPS.map(() => new THREE.MeshBasicMaterial({ toneMapped: false })), [])
  useLayoutEffect(() => {
    car.current.traverse((o) => {
      const k = LAMPS.indexOf(o.name)
      if (o.isMesh && k >= 0) o.material = lamps[k]
    })
  })
  useFrame(({ clock }) => {
    // two quick flashes on one side, then two on the other
    const beat = Math.floor(clock.elapsedTime * 12) % 8
    const lit = beat % 2 === 0 ? (beat < 4 ? 0 : 1) : -1
    lamps.forEach((m, k) => {
      m.color.setRGB(k === lit ? 6 : 0.35, k === lit ? 0.12 : 0.01, k === lit ? 0.12 : 0.01)
      flares.current[k].visible = k === lit
    })
    glow.current.material.opacity = lit < 0 ? 0.3 : 0.8
  })
  return (
    <group>
      {LAMPS.map((name, k) => (
        <sprite key={name} ref={(s) => (flares.current[k] = s)} position={[k ? -0.33 : 0.33, 1.17, -0.06]} scale={2.4} renderOrder={3}>
          <spriteMaterial map={soft} color="#ff1c2c" transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
        </sprite>
      ))}
      <mesh ref={glow} position-y={0.07} rotation-x={-Math.PI / 2} renderOrder={2}>
        <planeGeometry args={[13, 15]} />
        <meshBasicMaterial map={soft} color="#ff2030" transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </mesh>
    </group>
  )
}

/** One mode's other cars. `refs` collects their groups; PlayerCar moves them, and hides those of the other mode. */
export default function Opponents({ cars, police, refs, shadow, scale }) {
  useLayoutEffect(() => {
    for (const g of refs.current) g?.traverse((o) => o.isMesh && (o.castShadow = false))
  })
  const body = useRef()
  return cars.map((car, k) => (
    <group key={car.id} ref={(g) => (refs.current[k] = g)} scale={scale}>
      <mesh material={shadow} position-y={0.05} rotation-x={-Math.PI / 2} renderOrder={1}>
        <planeGeometry args={[3, 5.7]} />
      </mesh>
      <group ref={body} position-y={0.02} rotation-y={-Math.PI / 2 + (car.flip ? Math.PI : 0)}>
        <CarModel url={car.model} length={LENGTH} paint={car.paint} hide={car.hide} body={car.body} color={COLORS[k % 3]} wheels={car.id} flip={car.flip} merge />
      </group>
      {police && <PoliceLights car={body} />}
    </group>
  ))
}

/** Glowing arch over the road at the next checkpoint */
export function CheckpointGate({ track, rule }) {
  const { path, lift = 0, laps } = track
  const group = useRef()
  const width = path.half + 1.2
  const banner = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 1024
    c.height = 96
    const ctx = c.getContext('2d')
    ctx.fillStyle = '#ff2e47'
    ctx.fillRect(0, 0, 1024, 96)
    ctx.fillStyle = '#fff'
    ctx.font = '700 60px Unbounded, "Arial Black", sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText('CHECKPOINT', 512, 52)
    const map = new THREE.CanvasTexture(c)
    map.colorSpace = THREE.SRGBColorSpace
    return map
  }, [])
  useFrame(() => {
    const race = telemetry.race
    const gate = race?.gate ?? 1
    // the last one is the finish line, which has its own arch
    group.current.scale.setScalar(race?.rule === rule && gate < rule.count * laps ? path.scale : 0.0001)
    const i = Math.round((gate * path.n) / rule.count) % path.n
    group.current.position.set(path.x[i] * path.scale, path.y[i] * path.scale + lift, path.z[i] * path.scale)
    group.current.rotation.y = Math.atan2(path.tx[i], path.tz[i])
  })
  return (
    <group ref={group}>
      {[-1, 1].map((k) => (
        <mesh key={k} position={[k * width, 2.6, 0]}>
          <boxGeometry args={[0.3, 5.2, 0.3]} />
          <meshBasicMaterial color="#ff2e47" />
        </mesh>
      ))}
      {/* turned to face the cars coming towards it */}
      <mesh position={[0, 5.2, 0]} rotation-y={Math.PI}>
        <planeGeometry args={[width * 2, 1.25]} />
        <meshBasicMaterial map={banner} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, 0.03, 0]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[path.half * 2, 1]} />
        <meshBasicMaterial color="#ff2e47" transparent opacity={0.55} depthWrite={false} />
      </mesh>
    </group>
  )
}
