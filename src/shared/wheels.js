import * as THREE from 'three'

/*
 * Turning wheels. The car models have no moving parts, so each wheel is cut out by its place:
 * everything inside the tyre's outline becomes its own part that can roll and steer.
 * Numbers are metres on a car 4.1 m long, nose or tail along X and standing on y = 0:
 * [x, height of the middle, inner side, outer side, radius], the same on the left and right.
 * A wheel that was modelled turned or leaning has its own entry: [x, y, z, half width, radius, axle x, axle y, axle z].
 */
const MADE_FOR = 4.1
const WHEELS = {
  p1: [[1.082, 0.313, 0.58, 0.83, 0.286], [-1.317, 0.296, 0.58, 0.86, 0.298]],
  '720s': [[1.105, 0.306, 0.59, 0.87, 0.307], [-1.285, 0.306, 0.55, 0.86, 0.307]],
  'stock-racer': [[1.22, 0.285, 0.54, 0.75, 0.285], [-1.05, 0.29, 0.53, 0.75, 0.29]],
  'open-top': [[1.14, 0.285, 0.63, 0.86, 0.285], [-1.28, 0.305, 0.58, 0.86, 0.305]],
  wedge: [[1.02, 0.275, 0.6, 0.83, 0.275], [-1.21, 0.295, 0.54, 0.85, 0.295]],
  storm: [[1.06, 0.285, 0.58, 0.84, 0.285], [-1.23, 0.305, 0.53, 0.86, 0.305]],
  street: [
    [1.055, 0.44, 0.798, 0.17, 0.309, 0.011, 0.092, 0.996],
    [1.055, 0.438, -0.755, 0.17, 0.309, -0.01, -0.085, 0.996],
    [-1.091, 0.421, 0.776, 0.13, 0.299, -0.178, 0.091, 0.98],
    [-1.09, 0.415, -0.733, 0.13, 0.299, -0.175, -0.081, 0.981],
  ],
  'rear-rocket': [
    [1.173, 0.279, 0.637, 0.14, 0.281, -0.354, 0, 0.935],
    [1.236, 0.279, -0.631, 0.14, 0.281, -0.345, 0, 0.939],
    [-0.874, 0.279, 0.639, 0.14, 0.281, 0, 0, 1],
    [-0.872, 0.279, -0.64, 0.14, 0.281, 0, 0, 1],
  ],
  'golden-era': [[1.11, 0.3, 0.6, 0.88, 0.3], [-1.48, 0.335, 0.55, 0.88, 0.335]],
  'formula-five': [[1.15, 0.3, 0.66, 0.96, 0.3], [-1.54, 0.32, 0.56, 0.96, 0.32]],
  'turbo-legend': [[1.18, 0.3, 0.68, 0.95, 0.3], [-1.49, 0.3, 0.58, 0.95, 0.3]],
  'gt-striker': [[1.045, 0.334, 0.58, 0.89, 0.301], [-1.267, 0.304, 0.56, 0.89, 0.305]],
  'gt-bruiser': [[1.28, 0.28, 0.5, 0.79, 0.28], [-1.09, 0.29, 0.51, 0.82, 0.29]],
  'long-tail': [[1.07, 0.29, 0.58, 0.85, 0.29], [-1.32, 0.315, 0.54, 0.86, 0.315]],
  'wind-viper': [[1.14, 0.295, 0.56, 0.84, 0.295], [-1.32, 0.315, 0.55, 0.86, 0.315]],
  police: [[1.06, 0.31, 0.58, 0.88, 0.31], [-1.49, 0.33, 0.54, 0.88, 0.33]],
}
// brake calipers and their holders, as each model names them: they steer with the wheel but don't roll
const STANDS_STILL = /calip|SM_Brake_|EXT_Mechanics|EXT_Decals|suport|supportlogo|Cylinder00[01]_3|\/Base$/i
const MOST_LOCK = 0.46 // radians
const FASTEST = 24 // rad/s: past this a rolling wheel seems to flicker or run backwards on a 60 Hz screen

const mirrored = ([x, y, inner, outer, r]) =>
  [1, -1].map((k) => [x, y, (k * (inner + outer)) / 2, (outer - inner) / 2, r, 0, 0, 1])

/**
 * Cuts the wheels out of a prepared car model. `flip`: its nose points the other way.
 * `body`: name of its paint, which is never part of a wheel. Sets model.userData.roll.
 */
export function cutWheels(model, id, length, flip = false, body) {
  const spec = WHEELS[id]
  if (!spec) return
  const nose = flip ? -1 : 1
  const size = length / MADE_FOR
  const wheels = (spec[0].length === 5 ? spec.flatMap(mirrored) : spec).map(([x, y, z, half, r, ax, ay, az]) => {
    const steer = new THREE.Group()
    const spin = new THREE.Group()
    steer.position.set(x, y, z).multiplyScalar(size)
    steer.add(spin)
    return { steer, spin, at: steer.position, half: half * size + 0.025, reach: r * size * 1.012 + 0.004, r: r * size, out: Math.sign(z), axis: new THREE.Vector3(ax, ay, az).normalize(), front: x * nose > 0, straight: -Math.atan2(ax, az), angle: 0 }
  })

  model.updateMatrixWorld(true)
  const toModel = model.matrixWorld.clone().invert()
  const meshes = []
  model.traverse((o) => o.isMesh && !o.isSkinnedMesh && o.visible && o.geometry.attributes.position && meshes.push(o))
  const paint = body && new RegExp(body, 'i')
  const p = new THREE.Vector3()
  const m = new THREE.Matrix4()
  const box = new THREE.Box3()
  for (const mesh of meshes) {
    if (paint?.test(mesh.material.name)) continue
    const g = mesh.geometry
    m.multiplyMatrices(toModel, mesh.matrixWorld)
    if (!g.boundingBox) g.computeBoundingBox()
    box.copy(g.boundingBox).applyMatrix4(m)
    const near = wheels.filter((w) => box.distanceToPoint(w.at) < w.reach)
    if (!near.length) continue

    // which wheel holds each corner (0 = none), then each triangle whose corners all agree
    const pos = g.attributes.position
    const owner = new Uint8Array(pos.count)
    let any = false
    for (let i = 0; i < pos.count; i++) {
      p.fromBufferAttribute(pos, i).applyMatrix4(m)
      for (const w of near) {
        const dx = p.x - w.at.x
        const dy = p.y - w.at.y
        const dz = p.z - w.at.z
        const along = dx * w.axis.x + dy * w.axis.y + dz * w.axis.z
        const outward = along * w.out
        if (outward < -w.half || outward > w.half + 0.03) continue
        if (dx * dx + dy * dy + dz * dz - along * along > w.reach * w.reach) continue
        owner[i] = wheels.indexOf(w) + 1
        any = true
        break
      }
    }
    if (!any) continue
    const count = g.index ? g.index.count : pos.count
    const lists = wheels.map(() => [])
    const rest = []
    for (let i = 0; i < count; i += 3) {
      const a = g.index ? g.index.getX(i) : i
      const b = g.index ? g.index.getX(i + 1) : i + 1
      const c = g.index ? g.index.getX(i + 2) : i + 2
      const k = owner[a]
      ;(k && k === owner[b] && k === owner[c] ? lists[k - 1] : rest).push(a, b, c)
    }
    if (rest.length === count) continue

    // the new parts share the original's points, so this costs almost no memory
    const part = (list) => {
      const n = new THREE.BufferGeometry()
      for (const key in g.attributes) n.setAttribute(key, g.attributes[key])
      n.setIndex(list)
      n.boundingBox = g.boundingBox
      n.boundingSphere = g.boundingSphere ?? (g.computeBoundingSphere(), g.boundingSphere)
      return n
    }
    const still = STANDS_STILL.test(`${mesh.name}/${mesh.material.name}`)
    lists.forEach((list, k) => {
      if (!list.length) return
      const w = wheels[k]
      const piece = new THREE.Mesh(part(list), mesh.material)
      piece.name = mesh.name
      piece.castShadow = piece.receiveShadow = true
      piece.renderOrder = mesh.renderOrder
      piece.matrixAutoUpdate = false
      piece.matrix.makeTranslation(-w.at.x, -w.at.y, -w.at.z).multiply(m)
      ;(still ? w.steer : w.spin).add(piece)
    })
    if (rest.length) mesh.geometry = part(rest)
    else mesh.removeFromParent()
  }
  for (const w of wheels) model.add(w.steer)

  model.userData.wheelGroups = wheels.flatMap((w) => [w.spin, w.steer])
  let lock = 0
  model.userData.roll = (speed, steer, dt) => {
    // less lock at speed, like a driver's hands; a little late, so computer drivers don't twitch
    lock += ((steer * MOST_LOCK) / (1 + Math.abs(speed) * 0.035) - lock) * (1 - Math.exp(-12 * dt))
    for (const w of wheels) {
      const turn = speed / w.r
      w.angle -= nose * FASTEST * Math.tanh(turn / FASTEST) * dt
      w.spin.quaternion.setFromAxisAngle(w.axis, w.angle % (Math.PI * 2))
      w.steer.rotation.y = w.straight + (w.front ? lock : 0)
    }
  }
  model.userData.roll(0, 0, 0)
}

/** Turns the wheels of the car inside `group` */
export function rollWheels(group, speed, steer, dt) {
  const d = group.userData
  if (!d.roll) group.traverse((o) => o !== group && o.userData.roll && (d.roll = o.userData.roll))
  d.roll?.(speed, steer, dt)
}
