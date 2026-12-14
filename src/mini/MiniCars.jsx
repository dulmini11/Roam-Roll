import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import { bakeParts, normalizeParts, meshesUnder } from '../shared/kit'
import InstancedParts from '../shared/InstancedParts'
import { CARS } from '../shared/cars'
import { samples, LAP_LENGTH } from './MiniTrack'
import { LANE } from './layout'

const LENGTH = 8
const NONE = []

// the lighter Garage models, as toys: racing = [lap start, lane, speed], parked = [x, z, rot]
const FLEET = [
  { id: 'p1', racing: [[0.12, 1, 46]], parked: [[-54, 104, 2.3], [100, -8, Math.PI / 2], [100, 40, Math.PI / 2]] },
  { id: '720s', racing: [[0.1, -1, 43]], parked: [[100, 4, Math.PI / 2]] },
  { id: 'golden-era', racing: [[0.6, 1, 44]], parked: [[100, 16, Math.PI / 2]] },
  { id: 'long-tail', racing: [[0.57, -1, 47]], parked: [[-32, 121, 0.9], [100, 28, Math.PI / 2]] },
]

function Car({ id, racing, parked }) {
  const car = CARS.find((c) => c.id === id)
  const { scene } = useGLTF(car.model)
  const parts = useMemo(() => {
    const meshes = meshesUnder(scene).filter((m) => !car.hide?.includes(m.name))
    const list = normalizeParts(bakeParts(meshes, scene, { mergeColors: true }), { length: LENGTH, alongZ: true })
    list.forEach((p) => {
      if (p.material.transmission > 0) Object.assign(p.material, { transmission: 0, transparent: true, opacity: 0.35 })
    })
    return list
  }, [scene, car])
  const items = useMemo(() => parked.map(([x, z, rot]) => ({ x, y: 0.05, z, rot })), [parked])
  return (
    <>
      <InstancedParts parts={parts} items={items} />
      {racing.map((r, i) => (
        <Racer key={i} parts={parts} run={r} />
      ))}
    </>
  )
}

// follows its slot round the lap, slowing for corners
function Racer({ parts, run: [start, lane, speed] }) {
  const ref = useRef()
  const at = useRef(start * samples.n)
  const v = useRef(speed)
  const perM = samples.n / LAP_LENGTH
  useFrame((_, dt) => {
    const n = samples.n
    const step = Math.min(dt, 0.05)
    const ahead = Math.abs(samples.curv[Math.floor(at.current + 14) % n])
    const want = speed * (1 - Math.min(0.5, ahead * 9))
    v.current += (want - v.current) * Math.min(1, step * 2.5)
    at.current = (at.current + v.current * perM * step) % n
    const i = Math.floor(at.current)
    const f = at.current - i
    const a = samples.pts[i], b = samples.pts[i + 1]
    const s = samples.sides[i], s2 = samples.sides[i + 1]
    const sx = s.x + (s2.x - s.x) * f
    const sz = s.y + (s2.y - s.y) * f
    ref.current.position.set(a.x + (b.x - a.x) * f + sx * lane * LANE, a.y + (b.y - a.y) * f + 0.2, a.z + (b.z - a.z) * f + sz * lane * LANE)
    ref.current.rotation.order = 'YXZ'
    ref.current.rotation.x = -Math.atan2(b.y - a.y, Math.hypot(b.x - a.x, b.z - a.z)) // nose up on the ramps
    ref.current.rotation.y = Math.atan2(sz, -sx) // travel direction is the side vector turned 90°
  })
  return (
    <group ref={ref}>
      {parts.map((p, i) => (
        <mesh key={i} geometry={p.geometry} material={p.material} />
      ))}
      {/* soft dark patch under the car (the scene's shadows are drawn once) */}
      <mesh rotation-x={-Math.PI / 2} position-y={0.06} scale={[2.1, 4.4, 1]}>
        <circleGeometry args={[1, 20]} />
        <meshBasicMaterial color="#000" transparent opacity={0.55} depthWrite={false} />
      </mesh>
    </group>
  )
}

export default function MiniCars() {
  // the loading clip is filmed on an empty track
  const demo = new URLSearchParams(window.location.search).has('demo')
  return FLEET.map((c) => <Car key={c.id} {...c} racing={demo ? NONE : c.racing} />)
}
