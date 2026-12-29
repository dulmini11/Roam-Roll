import { useLayoutEffect, useMemo, useRef } from 'react'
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

/**
 * Keeps only the copies in the camera's view drawn (`radius` = size of one copy in metres, or a function of
 * the item). Instanced copies are otherwise all drawn whenever any one of them is in view, which is slow for
 * detailed models. Copies further than `distance` away use the parts in the `far` group instead.
 */
function CullCopies({ near, far, items, radius, distance }) {
  const last = useRef([])
  const shadowFrame = useRef(null)
  const balls = useMemo(
    () => items.map((it) => {
      const r = typeof radius === 'function' ? radius(it) : radius
      return new THREE.Sphere(new THREE.Vector3(it.x, (it.y ?? 0) + r * 0.5, it.z), r)
    }),
    [items, radius]
  )
  useFrame(({ camera, gl }) => {
    camera.updateMatrixWorld()
    frustum.setFromProjectionMatrix(view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
    // a frame that redraws the shadows needs every copy, or shadows of hidden ones would vanish
    // (this also readies every model during loading, so none causes a freeze when first seen)
    const all = gl.shadowMap.needsUpdate
    const eye = camera.position
    // each copy's place: 0 = not drawn, 1 = full model, 2 = the far one
    let same = last.current.length === items.length && shadowFrame.current === all
    for (let i = 0; i < items.length; i++) {
      const b = balls[i]
      let k = all || frustum.intersectsSphere(b) ? 1 : 0
      if (k && far && !all) {
        // a little slack, so a copy right at the edge doesn't switch back and forth
        const limit = distance + b.radius + (last.current[i] === 2 ? -4 : 4)
        if ((eye.x - b.center.x) ** 2 + (eye.z - b.center.z) ** 2 > limit * limit) k = 2
      }
      if (last.current[i] !== k) {
        last.current[i] = k
        same = false
      }
    }
    if (same) return
    shadowFrame.current = all
    last.current.length = items.length
    fill(near.current, last.current, 1)
    // the far copies are drawn once too when everything is readied, but never into the shadows
    if (far) fill(far.current, last.current, all ? 1 : 2)
  })
  return null
}

function fill(group, places, which) {
  for (const mesh of group.children) {
    mesh.frustumCulled = false // done here, copy by copy
    const full = (mesh.userData.full ??= { m: mesh.instanceMatrix.array.slice(), c: mesh.instanceColor?.array.slice() })
    const m = mesh.instanceMatrix.array
    let to = 0
    for (let i = 0; i < places.length; i++) {
      if (places[i] !== which) continue
      for (let k = 0; k < 16; k++) m[to * 16 + k] = full.m[i * 16 + k]
      if (full.c) for (let k = 0; k < 3; k++) mesh.instanceColor.array[to * 3 + k] = full.c[i * 3 + k]
      to++
    }
    mesh.count = to
    mesh.visible = to > 0
    mesh.instanceMatrix.needsUpdate = true
    if (full.c) mesh.instanceColor.needsUpdate = true
  }
}

/** The same, for detailed models: copies outside the camera's view are skipped, and distant ones can use lighter `farParts` */
export function CulledParts({ radius, farParts, distance, ...props }) {
  const near = useRef()
  const far = useRef()
  if (!props.items.length) return null
  return (
    <>
      <group ref={near}>
        <InstancedParts {...props} />
      </group>
      {farParts && (
        <group ref={far}>
          <InstancedParts {...props} parts={farParts} castShadow={false} />
        </group>
      )}
      <CullCopies near={near} far={farParts && far} items={props.items} radius={radius} distance={distance} />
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
