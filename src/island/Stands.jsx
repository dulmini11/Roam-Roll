import { useMemo } from 'react'
import { useGLTF } from '@react-three/drei'
import { CulledParts } from '../shared/InstancedParts'
import { bakeParts, meshesUnder, normalizeParts } from '../shared/kit'
import { STANDS } from './layout'
import { roughParts } from '../shared/farShapes'

const wide = (it) => it.scale * 0.6

const URL = '/models/island/stadium.glb'
useGLTF.preload(URL)

// the model's seats face -X; these turns point them at the track
const FACING = { north: -Math.PI / 2, south: Math.PI / 2, east: Math.PI, west: 0 }

/** Long grandstands from your stadium model, lined up beside the track */
export default function Stands() {
  const scene = useGLTF(URL).scene
  // model is ~1 unit long after this (its long side is along Z), so scale = length in metres
  const parts = useMemo(() => normalizeParts(bakeParts(meshesUnder(scene), scene), { length: 1 }), [scene])
  const farParts = useMemo(() => roughParts(parts, 0.0022), [parts])
  const stands = useMemo(() => STANDS.map((s) => [{ x: s.x, z: s.z, rot: FACING[s.face], scale: s.length }]), [])
  return stands.map((items, i) => <CulledParts key={i} parts={parts} farParts={farParts} distance={25} radius={wide} items={items} />)
}
