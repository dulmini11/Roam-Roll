import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

const KEEP = /^lamp_(left|right)$/ // the police car's lamps flash on their own

// a copy with only the points it uses, as plain numbers, placed where `matrix` puts it
function bake({ geometry: g }, matrix) {
  const count = g.index ? g.index.count : g.attributes.position.count
  const to = new Int32Array(g.attributes.position.count).fill(-1)
  const used = []
  const index = new Uint32Array(count)
  for (let i = 0; i < count; i++) {
    const v = g.index ? g.index.getX(i) : i
    if (to[v] < 0) to[v] = used.push(v) - 1
    index[i] = to[v]
  }
  // a mirrored part would show its inside
  if (matrix.determinant() < 0) for (let i = 0; i < count; i += 3) [index[i], index[i + 1]] = [index[i + 1], index[i]]
  const out = new THREE.BufferGeometry()
  for (const [name, a] of Object.entries(g.attributes)) {
    const n = a.itemSize
    const data = new Float32Array(used.length * n)
    for (let i = 0; i < used.length; i++) for (let k = 0; k < n; k++) data[i * n + k] = a.getComponent(used[i], k)
    out.setAttribute(name, new THREE.BufferAttribute(data, n))
  }
  out.setIndex(new THREE.BufferAttribute(index, 1))
  return out.applyMatrix4(matrix)
}

/**
 * Some car files are cut into hundreds of small pieces, and each is a separate job for the computer in every
 * frame. This joins all pieces of one material, apart for the body and for each wheel.
 * Returns the new shapes, to be disposed of with the car.
 */
export function mergeCar(model) {
  model.updateMatrixWorld(true)
  const made = []
  const wheels = model.userData.wheelGroups ?? []
  for (const root of [...wheels, model]) {
    const inverse = root.matrixWorld.clone().invert()
    const sets = new Map()
    const visit = (o) => {
      if (!o.visible || (o !== root && wheels.includes(o))) return
      if (o.isMesh && !o.isSkinnedMesh && !Array.isArray(o.material) && !KEEP.test(o.name) && !o.geometry.morphAttributes.position) {
        const key = [o.material.uuid, o.renderOrder, Object.keys(o.geometry.attributes).sort()].join()
        if (!sets.has(key)) sets.set(key, [])
        sets.get(key).push(o)
      }
      o.children.forEach(visit)
    }
    visit(root)
    for (const list of sets.values()) {
      if (list.length < 2) continue
      const parts = list.map((o) => bake(o, new THREE.Matrix4().multiplyMatrices(inverse, o.matrixWorld)))
      const geometry = mergeGeometries(parts)
      if (!geometry) continue
      const mesh = new THREE.Mesh(geometry, list[0].material)
      mesh.name = list[0].name
      mesh.castShadow = mesh.receiveShadow = true
      mesh.renderOrder = list[0].renderOrder
      for (const o of list) {
        if (o.children.length) o.geometry = new THREE.BufferGeometry() // still carries other parts
        else o.removeFromParent()
      }
      root.add(mesh)
      made.push(geometry)
    }
  }
  return made
}
