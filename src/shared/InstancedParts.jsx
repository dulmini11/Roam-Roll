import { useLayoutEffect, useRef } from 'react'
import * as THREE from 'three'

const dummy = new THREE.Object3D()

function PartMesh({ part, items, castShadow, receiveShadow }) {
  const ref = useRef()
  useLayoutEffect(() => {
    items.forEach((it, i) => {
      dummy.position.set(it.x, it.y ?? 0, it.z)
      dummy.rotation.set(0, it.rot ?? 0, 0)
      dummy.scale.setScalar(it.scale ?? 1)
      dummy.updateMatrix()
      ref.current.setMatrixAt(i, dummy.matrix)
    })
    ref.current.instanceMatrix.needsUpdate = true
    ref.current.computeBoundingSphere()
  }, [items])
  return (
    <instancedMesh
      ref={ref}
      args={[part.geometry, part.material, items.length]}
      castShadow={castShadow}
      receiveShadow={receiveShadow}
    />
  )
}

/** Draws every part of a baked model once per item ({ x, y, z, rot, scale }) */
export default function InstancedParts({ parts, items, castShadow = true, receiveShadow = true }) {
  if (!items.length) return null
  return parts.map((p, i) => (
    <PartMesh key={i} part={p} items={items} castShadow={castShadow} receiveShadow={receiveShadow} />
  ))
}
