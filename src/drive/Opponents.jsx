import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import CarModel from '../shared/CarModel'
import { CARS } from '../shared/cars'
import { telemetry } from './telemetry'

const LENGTH = 4.1
const COLORS = ['#d8262f', '#e9e9ec', '#1f5fd0']
const byId = (id) => CARS.find((c) => c.id === id)

/** The models for a race's other cars. Never the player's own model, so they're easy to tell apart. */
export function pickRivals(rule, playerId) {
  if (rule.type === 'police') return [byId(playerId === '720s' ? 'p1' : '720s')]
  if (rule.type !== 'rivals') return []
  return rule.cars.map((id) => byId(id === playerId ? 'gt-bruiser' : id))
}

// "POLICE" for the bonnet and doors, as one flat sticker
function useSign() {
  return useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 512
    c.height = 128
    const ctx = c.getContext('2d')
    ctx.fillStyle = '#10141f'
    ctx.fillRect(0, 0, 512, 128)
    ctx.fillStyle = '#fff'
    ctx.font = '800 92px "Arial Black", Arial, sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText('POLICE', 256, 70, 470)
    const map = new THREE.CanvasTexture(c)
    map.colorSpace = THREE.SRGBColorSpace
    return new THREE.MeshBasicMaterial({ map, toneMapped: false })
  }, [])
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

// flashing red and blue bar on the roof, with its glow on the road (a real light would slow the whole city)
function PoliceLights() {
  const red = useRef()
  const blue = useRef()
  const glow = useRef()
  const sign = useSign()
  const soft = useMemo(softGlow, [])
  useFrame(({ clock }) => {
    const on = Math.floor(clock.elapsedTime * 5) % 2 === 0
    red.current.color.setRGB(on ? 4 : 0.25, 0.02, 0.03)
    blue.current.color.setRGB(0.02, 0.08, on ? 0.3 : 4.5)
    glow.current.color.set(on ? '#ff2030' : '#2a5cff')
  })
  return (
    <group>
      <mesh position={[0, 1.2, -0.25]}>
        <boxGeometry args={[1.1, 0.07, 0.26]} />
        <meshStandardMaterial color="#14161c" />
      </mesh>
      {[[red, 0.3], [blue, -0.3]].map(([ref, x]) => (
        <mesh key={x} position={[x, 1.29, -0.25]}>
          <boxGeometry args={[0.46, 0.13, 0.22]} />
          <meshBasicMaterial ref={ref} toneMapped={false} />
        </mesh>
      ))}
      {/* front of the light bar, readable in the player's rear view */}
      <mesh position={[0, 1.44, -0.25]} material={sign}>
        <planeGeometry args={[0.95, 0.2]} />
      </mesh>
      <mesh position-y={0.07} rotation-x={-Math.PI / 2} renderOrder={2}>
        <planeGeometry args={[13, 15]} />
        <meshBasicMaterial ref={glow} map={soft} transparent opacity={0.75} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </mesh>
    </group>
  )
}

/** One mode's other cars. `refs` collects their groups; PlayerCar moves them, and hides those of the other mode. */
export default function Opponents({ cars, police, refs, shadow, scale }) {
  useLayoutEffect(() => {
    for (const g of refs.current) g?.traverse((o) => o.isMesh && (o.castShadow = false))
  })
  return cars.map((car, k) => (
    <group key={car.id} ref={(g) => (refs.current[k] = g)} scale={scale}>
      <mesh material={shadow} position-y={0.05} rotation-x={-Math.PI / 2} renderOrder={1}>
        <planeGeometry args={[3, 5.7]} />
      </mesh>
      <group position-y={0.02} rotation-y={-Math.PI / 2 + (car.flip ? Math.PI : 0)}>
        <CarModel url={car.model} length={LENGTH} paint={car.paint} hide={car.hide} body={car.body} color={police ? '#f3f5f8' : COLORS[k % 3]} />
      </group>
      {police && <PoliceLights />}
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
