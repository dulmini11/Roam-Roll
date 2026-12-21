import { useMemo } from 'react'
import { useGLTF } from '@react-three/drei'
import { bakeParts, normalizeParts, meshesUnder } from '../shared/kit'
import InstancedParts from '../shared/InstancedParts'
import { CARS } from '../shared/cars'

const LENGTH = 8

// the lighter Garage models, parked round the track as toys: [x, z, rot]
const FLEET = [
  { id: 'p1', parked: [[-54, 104, 2.3], [100, -8, Math.PI / 2], [100, 40, Math.PI / 2]] },
  { id: '720s', parked: [[100, 4, Math.PI / 2]] },
  { id: 'golden-era', parked: [[100, 16, Math.PI / 2]] },
  { id: 'long-tail', parked: [[-32, 121, 0.9], [100, 28, Math.PI / 2]] },
]

function Car({ id, parked }) {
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
  return <InstancedParts parts={parts} items={items} />
}

export default function MiniCars() {
  return FLEET.map((c) => <Car key={c.id} {...c} />)
}
