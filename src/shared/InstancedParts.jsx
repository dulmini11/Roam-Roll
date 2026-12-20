import { useLayoutEffect, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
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

const frustum = new THREE.Frustum()
const view = new THREE.Matrix4()
const ball = new THREE.Sphere()

/**
 * Keeps only the copies in the camera's view drawn (`radius` = size of one copy in metres). Instanced
 * copies are otherwise all drawn whenever any one of them is in view, which is slow for detailed models.
 */
function CullCopies({ group, items, radius }) {
  const shown = useRef('')
  useFrame(({ camera, gl }) => {
    camera.updateMatrixWorld()
    frustum.setFromProjectionMatrix(view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
    // a frame that redraws the shadows needs every copy, or shadows of hidden ones would vanish
    // (this also readies every model during loading, so none causes a freeze when first seen)
    const all = gl.shadowMap.needsUpdate
    for (const mesh of group.current.children) mesh.frustumCulled = !all
    const list = items.filter((it) => {
      ball.center.set(it.x, (it.y ?? 0) + radius * 0.5, it.z)
      ball.radius = radius
      return all || frustum.intersectsSphere(ball)
    })
    const key = list.map((it) => items.indexOf(it)).join()
    if (key === shown.current) return
    shown.current = key
    for (const mesh of group.current.children) {
      const full = (mesh.userData.full ??= { m: mesh.instanceMatrix.array.slice(), c: mesh.instanceColor?.array.slice() })
      list.forEach((it, to) => {
        const from = items.indexOf(it)
        for (let k = 0; k < 16; k++) mesh.instanceMatrix.array[to * 16 + k] = full.m[from * 16 + k]
        if (full.c) for (let k = 0; k < 3; k++) mesh.instanceColor.array[to * 3 + k] = full.c[from * 3 + k]
      })
      mesh.count = list.length
      mesh.visible = list.length > 0
      mesh.instanceMatrix.needsUpdate = true
      if (full.c) mesh.instanceColor.needsUpdate = true
    }
  })
  return null
}

/** The same, for detailed models: copies outside the camera's view are skipped */
export function CulledParts({ radius, ...props }) {
  const group = useRef()
  return (
    <>
      <group ref={group}>
        <InstancedParts {...props} />
      </group>
      <CullCopies group={group} items={props.items} radius={radius} />
    </>
  )
}

/** Draws every part of a baked model once per item ({ x, y, z, rot, scale, color? }) */
export default function InstancedParts({ parts, items, castShadow = true, receiveShadow = true }) {
  if (!items.length) return null
  return parts.map((p, i) => (
    <PartMesh key={i} part={p} items={items} castShadow={castShadow} receiveShadow={receiveShadow} />
  ))
}
