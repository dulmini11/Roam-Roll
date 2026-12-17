import { useMemo } from 'react'
import * as THREE from 'three'
import { useGLTF } from '@react-three/drei'
import InstancedParts from '../shared/InstancedParts'
import { softLeaves } from '../shared/softLeaves'
import { bakeParts, meshesUnder } from '../shared/kit'

/*
 * Coconut palms from the Ocean Avenue city: "asphalt 7 miami" by amogusstrikesback2 on Sketchfab, CC BY 4.0
 * https://sketchfab.com/3d-models/asphalt-7-miami-9d445af719fb4817a5ed36b410f558e4
 */
const URL = '/models/island/palm.glb'
useGLTF.preload(URL)

/** spots: { x, z, rot, scale, tall } */
export default function Palms({ spots }) {
  const { scene } = useGLTF(URL)
  const [tall, short] = useMemo(
    () =>
      ['palm_tall', 'palm_short'].map((name) => {
        const parts = bakeParts(meshesUnder(scene.getObjectByName(name)), scene)
        parts.forEach(({ material: m }) => {
          m.side = THREE.DoubleSide
          m.color.setRGB(1.6, 1.6, 1.6) // sunnier than in the city
          softLeaves(m)
          m.map.anisotropy = 8
        })
        return parts
      }),
    [scene]
  )
  const [a, b] = useMemo(() => [spots.filter((s) => s.tall), spots.filter((s) => !s.tall)], [spots])
  return (
    <>
      <InstancedParts parts={tall} items={a} receiveShadow={false} />
      <InstancedParts parts={short} items={b} receiveShadow={false} />
    </>
  )
}
