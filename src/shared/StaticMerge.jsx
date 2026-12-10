import { useLayoutEffect, useRef } from 'react'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

// flat copy of a mesh in root space, with its material colour stored per vertex
function bake(mesh, toRoot) {
  const src = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', src.attributes.position.clone())
  g.setAttribute('normal', src.attributes.normal.clone())
  const n = g.attributes.position.count
  const c = mesh.material.color
  const own = mesh.material.vertexColors && src.attributes.color
  const col = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) {
    col[i * 3] = c.r * (own ? own.getX(i) : 1)
    col[i * 3 + 1] = c.g * (own ? own.getY(i) : 1)
    col[i * 3 + 2] = c.b * (own ? own.getZ(i) : 1)
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3))
  return g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(toRoot, mesh.matrixWorld))
}

/**
 * Draws all plain-coloured, never-moving meshes inside it as a handful of merged ones (far fewer draw calls).
 * Left alone: textured, see-through and instanced meshes, and anything under a group with userData.moves.
 */
export default function StaticMerge({ children }) {
  const root = useRef()
  const out = useRef()
  useLayoutEffect(() => {
    root.current.updateWorldMatrix(true, true)
    const toRoot = root.current.matrixWorld.clone().invert()
    const sets = new Map()
    const hidden = []
    const visit = (o) => {
      if (o.userData.moves) return
      const m = o.material
      if (o.isMesh && !o.isInstancedMesh && !m.map && !m.transparent && o.geometry.attributes.normal) {
        const lit = !m.isMeshBasicMaterial
        const metal = lit && m.metalness > 0.5
        const glow = lit && m.emissive.getHex() ? `${m.emissive.getHexString()}${m.emissiveIntensity}` : ''
        const key = [lit, metal, glow, m.side, o.castShadow].join()
        if (!sets.has(key)) sets.set(key, { lit, metal, m, o, geos: [] })
        sets.get(key).geos.push(bake(o, toRoot))
        o.visible = false
        hidden.push(o)
      }
      o.children.forEach(visit)
    }
    root.current.children.forEach(visit)
    const made = [...sets.values()].map(({ lit, metal, m, o, geos }) => {
      const side = m.side
      const glow = lit && { emissive: m.emissive, emissiveIntensity: m.emissiveIntensity }
      const mat = !lit
        ? new THREE.MeshBasicMaterial({ vertexColors: true, side, toneMapped: false })
        : metal
          ? new THREE.MeshStandardMaterial({ vertexColors: true, side, metalness: 0.75, roughness: 0.3, ...glow })
          : new THREE.MeshLambertMaterial({ vertexColors: true, side, ...glow })
      const mesh = new THREE.Mesh(mergeGeometries(geos), mat)
      geos.forEach((g) => g.dispose())
      mesh.castShadow = o.castShadow
      mesh.receiveShadow = lit
      out.current.add(mesh)
      return mesh
    })
    return () => {
      hidden.forEach((o) => (o.visible = true))
      made.forEach((m) => (m.removeFromParent(), m.geometry.dispose(), m.material.dispose()))
    }
  }, [])
  return (
    <>
      <group ref={root}>{children}</group>
      <group ref={out} />
    </>
  )
}
