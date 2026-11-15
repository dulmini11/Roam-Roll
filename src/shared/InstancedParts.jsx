import { useLayoutEffect, useRef } from 'react'
import * as THREE from 'three'

const dummy = new THREE.Object3D()
const tint = new THREE.Color()

function PartMesh({ part, items, castShadow, receiveShadow }) {
  const ref = useRef()
  useLayoutEffect(() => {
    items.forEach((it, i) => {
      dummy.position.set(it.x, it.y ?? 0, it.z)
      dummy.rotation.set(0, it.rot ?? 0, 0)
      // scale: one number, or [x, y, z] to stretch a copy (e.g. taller towers)
      if (Array.isArray(it.scale)) dummy.scale.set(...it.scale)
      else dummy.scale.setScalar(it.scale ?? 1)
      dummy.updateMatrix()
      ref.current.setMatrixAt(i, dummy.matrix)
      // optional per-copy tint: a colour, or [r, g, b] multipliers (above 1 brightens)
      if (it.color) ref.current.setColorAt(i, Array.isArray(it.color) ? tint.setRGB(...it.color) : tint.set(it.color))
    })
    ref.current.instanceMatrix.needsUpdate = true
    if (ref.current.instanceColor) ref.current.instanceColor.needsUpdate = true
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

/** Draws every part of a baked model once per item ({ x, y, z, rot, scale, color? }) */
export default function InstancedParts({ parts, items, castShadow = true, receiveShadow = true }) {
  if (!items.length) return null
  return parts.map((p, i) => (
    <PartMesh key={i} part={p} items={items} castShadow={castShadow} receiveShadow={receiveShadow} />
  ))
}
