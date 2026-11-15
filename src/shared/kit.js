import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

/*
 * Helpers that turn a loaded .glb into a few merged "parts" (one per material),
 * so hundreds of copies can be drawn cheaply with instancing.
 */

// float copy of an attribute (some models store quantised ints, which can't be merged with floats)
function toFloat(attr) {
  const n = attr.count
  const size = attr.itemSize
  const out = new Float32Array(n * size)
  for (let i = 0; i < n; i++) for (let k = 0; k < size; k++) out[i * size + k] = attr.getComponent(i, k)
  return new THREE.BufferAttribute(out, size)
}

// geometry in root space with only position / normal / uv, all floats, non-indexed
function bakeGeometry(mesh, toRoot) {
  let g = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone()
  const out = new THREE.BufferGeometry()
  out.setAttribute('position', toFloat(g.attributes.position))
  if (g.attributes.normal) out.setAttribute('normal', toFloat(g.attributes.normal))
  else {
    out.computeVertexNormals()
  }
  out.setAttribute(
    'uv',
    g.attributes.uv ? toFloat(g.attributes.uv) : new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)
  )
  out.applyMatrix4(new THREE.Matrix4().multiplyMatrices(toRoot, mesh.matrixWorld))
  return out
}

/**
 * Merge `meshes` (all under `root`) into parts grouped by material.
 * cutout: turn see-through foliage into alpha-tested (sorts correctly when instanced).
 */
export function bakeParts(meshes, root, { cutout = false, doubleSide = false, mergeColors = false, mergeByTexture = false } = {}) {
  root.updateMatrixWorld(true)
  const toRoot = new THREE.Matrix4().copy(root.matrixWorld).invert()
  const groups = new Map()
  const plain = [] // mergeColors: untextured parts, coloured per vertex and drawn together
  for (const m of meshes) {
    const mat = Array.isArray(m.material) ? m.material[0] : m.material
    const glows = mat.emissive && mat.emissive.getHex() !== 0
    if (mergeColors && !mat.map && !mat.transparent && !glows) {
      const g = bakeGeometry(m, toRoot)
      const c = mat.color ?? new THREE.Color(1, 1, 1)
      const n = g.attributes.position.count
      const col = new Float32Array(n * 3)
      for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3)
      g.setAttribute('color', new THREE.BufferAttribute(col, 3))
      plain.push(g)
      continue
    }
    // mergeByTexture: parts whose materials use the same texture image are drawn together
    const key = mergeByTexture && mat.map ? mat.map.source ?? mat.map : mat
    if (!groups.has(key)) groups.set(key, { mat, geos: [] })
    groups.get(key).geos.push(bakeGeometry(m, toRoot))
  }
  const merged = plain.length
    ? [{
        geometry: mergeGeometries(plain, false),
        material: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: doubleSide ? THREE.DoubleSide : THREE.FrontSide }),
      }]
    : []
  return merged.concat([...groups.values()].map(({ mat, geos }) => {
    const material = mat.clone()
    if (cutout && (material.transparent || material.alphaMap || material.map)) {
      material.transparent = false
      material.alphaTest = material.alphaTest || 0.5 // keep the model's own cut-off if it has one
      material.depthWrite = true
    }
    if (doubleSide) material.side = THREE.DoubleSide
    return { geometry: mergeGeometries(geos, false), material }
  }))
}

/**
 * Centre the parts on the ground (base at y = 0) and scale them.
 * height: target height, or length: target horizontal length (cars). alongZ turns the long side to Z.
 */
export function normalizeParts(parts, { height, length, alongZ = false }) {
  const box = new THREE.Box3()
  parts.forEach((p) => {
    p.geometry.computeBoundingBox()
    box.union(p.geometry.boundingBox)
  })
  let size = box.getSize(new THREE.Vector3())
  if (alongZ && size.x > size.z) {
    parts.forEach((p) => p.geometry.rotateY(Math.PI / 2))
    box.makeEmpty()
    parts.forEach((p) => {
      p.geometry.computeBoundingBox()
      box.union(p.geometry.boundingBox)
    })
    size = box.getSize(new THREE.Vector3())
  }
  const c = box.getCenter(new THREE.Vector3())
  const s = height ? height / size.y : length / Math.max(size.x, size.z)
  parts.forEach((p) => {
    p.geometry.translate(-c.x, -box.min.y, -c.z)
    p.geometry.scale(s, s, s)
    p.geometry.computeBoundingSphere()
  })
  return parts
}

const meshesUnder = (obj) => {
  const out = []
  obj.traverse((o) => o.isMesh && out.push(o))
  return out
}

const findByName = (scene, name) => {
  let hit = null
  scene.traverse((o) => {
    if (!hit && o.name === name) hit = o
  })
  return hit
}

/** Each direct child of the node called `parentName` becomes one model variant */
export function variantsFromChildren(scene, parentName, opts = {}) {
  const parent = findByName(scene, parentName)
  return parent.children
    .filter((c) => !opts.skip?.(c))
    .map((c) => normalizeParts(bakeParts(meshesUnder(c), scene, opts), opts))
}

/** Car pack: bodies are separate from wheels, so give each wheel to its nearest body */
export function carPackVariants(scene, opts) {
  scene.updateMatrixWorld(true)
  const root = findByName(scene, 'RootNode')
  const centre = (o) => new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3())
  const bodies = root.children.filter((c) => /body$/i.test(c.name)).map((b) => ({ node: b, c: centre(b), meshes: meshesUnder(b) }))
  for (const w of root.children.filter((c) => /^wheel/i.test(c.name))) {
    const wc = centre(w)
    let best = bodies[0]
    for (const b of bodies) if (Math.hypot(b.c.x - wc.x, b.c.z - wc.z) < Math.hypot(best.c.x - wc.x, best.c.z - wc.z)) best = b
    best.meshes.push(...meshesUnder(w))
  }
  return bodies.map((b) => normalizeParts(bakeParts(b.meshes, scene, opts), opts))
}

export { meshesUnder, findByName }
