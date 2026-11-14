import { useMemo } from 'react'
import { useGLTF } from '@react-three/drei'
import InstancedParts from '../shared/InstancedParts'
import { bakeParts, meshesUnder, normalizeParts } from '../shared/kit'
import { STANDS } from './layout'

const URL = '/models/island/stadium.glb'
useGLTF.preload(URL)

// the model's seats face -X; these turns point them at the track
const FACING = { north: -Math.PI / 2, south: Math.PI / 2, east: Math.PI, west: 0 }

/** Long grandstands from your stadium model, lined up beside the track */
export default function Stands() {
  const scene = useGLTF(URL).scene
  // model is ~1 unit long after this (its long side is along Z), so scale = length in metres
  const parts = useMemo(() => normalizeParts(bakeParts(meshesUnder(scene), scene), { length: 1 }), [scene])
  return STANDS.map((s, i) => (
    <InstancedParts key={i} parts={parts} items={[{ x: s.x, z: s.z, rot: FACING[s.face], scale: s.length }]} />
  ))
}
