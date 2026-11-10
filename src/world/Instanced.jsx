import { useLayoutEffect, useRef } from 'react'
import * as THREE from 'three'

const dummy = new THREE.Object3D()

/**
 * Renders many copies of one mesh in a single draw call.
 * `place(item, dummy, index)` sets position / rotation / scale on the dummy.
 */
export default function Instanced({ items, geometry, material, place, castShadow = true, receiveShadow = true }) {
  const ref = useRef()

  useLayoutEffect(() => {
    const mesh = ref.current
    items.forEach((item, i) => {
      dummy.position.set(0, 0, 0)
      dummy.rotation.set(0, 0, 0)
      dummy.scale.set(1, 1, 1)
      place(item, dummy, i)
      dummy.updateMatrix()
      mesh.setMatrixAt(i, dummy.matrix)
    })
    mesh.instanceMatrix.needsUpdate = true
    mesh.computeBoundingSphere()
  }, [items, place])

  return (
    <instancedMesh
      ref={ref}
      args={[geometry, material, items.length]}
      castShadow={castShadow}
      receiveShadow={receiveShadow}
    />
  )
}
