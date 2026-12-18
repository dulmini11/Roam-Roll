import * as THREE from 'three'
import { seededRandom } from '../world/track'

/*
 * Island Circuit layout (x = east, z = south, y = up). Island top is y = 0, sea is below.
 * An advanced circuit that crosses over itself four times:
 *   main straight (east) → turn 1 → down into a spiral loop that climbs a hill and crosses
 *   back over itself on a long viaduct → rolling downhill → climb onto the second bridge →
 *   high section → downhill to the far-west hairpin → back east at ground level,
 *   under that bridge → tight left onto the main straight.
 * Points are [x, z, height].
 */
export const ROAD_WIDTH = 13
export const SKIRT_SLOPE = 2.2 // embankment width per metre of height

const CIRCUIT_POINTS = [
  [-22, -55, 0], [0, -63, 0], [60, -64, 0], [140, -60, 0], // main straight
  [188, -42, 0], [212, -4, 0.5], [202, 40, 1], [168, 58, 0.8], // turn 1
  [132, 62, 0.3], [100, 70, 0], // dive into the spiral (passes under the viaduct)
  [78, 92, 1.5], [86, 122, 4], [118, 132, 7], [144, 112, 9], // climbing loop
  [140, 82, 10], [128, 62, 10.5], [118, 36, 10], // viaduct back over the track
  [95, 20, 8.5], [60, 26, 5.5], [25, 34, 3.8], // rolling downhill
  [-18, 42, 3.4], [-45, 15, 8.4], [-72, -10, 9], // up onto the second bridge
  [-112, -34, 9], [-160, -50, 9], [-200, -52, 8], // long elevated section (crossed twice from below)
  [-238, -30, 4.5], [-252, 4, 2], [-236, 40, 0.5], [-204, 56, 0], // downhill into the far-west hairpin
  [-178, 18, 0], [-188, -50, 0], // north, under the elevated section (bridge 3)
  [-186, -96, 0], [-160, -120, 0], [-124, -112, 0], [-116, -78, 0], // loop round the north
  [-122, -38, 0], // back south, under the elevated section again (bridge 4)
  [-126, 6, 0], [-100, 46, 0], [-72, 30, 0], [-46, 12, 0], [-26, -6, 0], [-28, -34, 0], // under bridge 2
]

export const circuit = new THREE.CatmullRomCurve3(
  CIRCUIT_POINTS.map(([x, z, y]) => new THREE.Vector3(x, y, z)),
  true,
  'centripetal'
)

const SAMPLES = circuit.getSpacedPoints(700)

// Find every place the track crosses over itself (close on the map, far apart in height).
// Road within BRIDGE_RADIUS of a crossing, on the upper level, becomes a bridge.
export const BRIDGE_RADIUS = 34
export const CROSSINGS = (() => {
  const out = []
  const n = SAMPLES.length
  for (let i = 0; i < n; i++)
    for (let j = i + 40; j < n - 40 + i && j < n; j++) {
      const a = SAMPLES[i]
      const b = SAMPLES[j]
      if (Math.abs(a.y - b.y) < 5) continue
      if ((a.x - b.x) ** 2 + (a.z - b.z) ** 2 > 16) continue
      const x = (a.x + b.x) / 2
      const z = (a.z + b.z) / 2
      if (!out.some((c) => Math.hypot(c.x - x, c.z - z) < 40)) out.push({ x, z, low: Math.min(a.y, b.y) })
    }
  return out
})()

// network of narrow service roads (open curves), like the access roads in the picture
const road = (pts) => new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal')
export const SERVICE_ROADS = [
  // ring road around the west and south
  road([[-30, -96], [-66, -150], [-150, -180], [-214, -142], [-276, -70], [-294, 28], [-258, 94], [-180, 128], [-80, 146], [40, 166], [140, 168]]),
  // from the ring road to the main car park
  road([[-30, -96], [0, -112], [30, -124]]),
  // east side: car park → round the east end → joins the ring road in the south
  road([[170, -112], [232, -84], [264, -24], [262, 50], [236, 116], [190, 158], [140, 168]]),
  // little car park in the south-west
  road([[-130, 118], [-130, 140]]),
  // track-side access road along the back of the pit garages
  road([[-30, -96], [-10, -92], [60, -92], [150, -92], [176, -100]]),
]
const SERVICE_SAMPLES = SERVICE_ROADS.flatMap((r) => r.getSpacedPoints(Math.ceil(r.getLength() / 3)))
const nearService = (x, z, gap) => SERVICE_SAMPLES.some((p) => (p.x - x) ** 2 + (p.z - z) ** 2 < gap * gap)

// distance to the circuit, counting raised road's embankment as part of it
export function distanceToCircuit(x, z) {
  let min = Infinity
  for (const p of SAMPLES) {
    const d = Math.hypot(p.x - x, p.z - z) - p.y * SKIRT_SLOPE
    if (d < min) min = d
  }
  return min
}

// --- Island coastline: a wobbly ellipse ---
const ISLAND = { cx: -10, cz: 0, a: 320, b: 220 }

function wobble(t) {
  return 1 + Math.sin(t * 3 + 1.3) * 0.07 + Math.sin(t * 5 + 0.4) * 0.04 + Math.sin(t * 11 + 2.1) * 0.015
}

export function coastline(grow = 0, steps = 240) {
  return Array.from({ length: steps }, (_, i) => {
    const t = (i / steps) * Math.PI * 2
    const f = wobble(t)
    const x = Math.cos(t) * ISLAND.a * f
    const z = Math.sin(t) * ISLAND.b * f
    const len = Math.hypot(x, z)
    const k = 1 + grow / len
    return [ISLAND.cx + x * k, ISLAND.cz + z * k]
  })
}

// roughly how many metres inside the coast a point is (negative = sea)
export function inland(x, z) {
  const nx = (x - ISLAND.cx) / ISLAND.a
  const nz = (z - ISLAND.cz) / ISLAND.b
  const t = Math.atan2(nz, nx)
  return (wobble(t) - Math.hypot(nx, nz)) * ISLAND.b
}

// --- Buildings and features (rectangles: x0, x1, z0, z1) ---
export const PIT = { x0: 10, x1: 140, z0: -86, z1: -74 }
// long grandstands (your stadium model) beside the track: centre, length, and which way the seats face
export const STANDS = [
  { x: 80, z: -35, length: 150, face: 'north' }, // main straight, opposite the pit building
  { x: -150, z: -148, length: 84, face: 'south' }, // along the top of the north loop
]
const STAND_DEPTH = 26
export const GRANDSTANDS = STANDS.map((s) => ({
  x0: s.x - s.length / 2,
  x1: s.x + s.length / 2,
  z0: s.z - STAND_DEPTH / 2,
  z1: s.z + STAND_DEPTH / 2,
}))
export const PARKING = { x0: 30, x1: 170, z0: -150, z1: -100 }
export const PARKING2 = { x0: -160, x1: -100, z0: 92, z1: 118 }
export const WHEEL = { x: 205, z: -118, r: 18 }
export const PONDS = [
  { x: 160, z: 4, rx: 17, rz: 11 },
  { x: -212, z: 6, rx: 9, rz: 7 },
]

const inRect = (x, z, r, pad) => x > r.x0 - pad && x < r.x1 + pad && z > r.z0 - pad && z < r.z1 + pad
const inPond = (x, z, pad) => PONDS.some((l) => ((x - l.x) / (l.rx + pad)) ** 2 + ((z - l.z) / (l.rz + pad)) ** 2 < 1)

// free land for nature?
export function isFree(x, z, { coast = 16, road = 16, pad = 5 } = {}) {
  if (inland(x, z) < coast) return false
  if (inRect(x, z, PIT, pad) || inRect(x, z, PARKING, pad) || inRect(x, z, PARKING2, pad)) return false
  if (GRANDSTANDS.some((g) => inRect(x, z, g, pad))) return false
  if (Math.hypot(x - WHEEL.x, z - WHEEL.z) < WHEEL.r + pad) return false
  if (inPond(x, z, pad)) return false
  if (distanceToCircuit(x, z) < road) return false
  if (nearService(x, z, 7)) return false
  return true
}

/** Forest groves (clumps of trees) plus loners; mostly green, a few autumn trees */
export function forestSpots(seed = 3) {
  const rand = seededRandom(seed)
  const spots = []
  const tryAdd = (x, z) => {
    if (!isFree(x, z)) return
    if (spots.some((t) => (t.x - x) ** 2 + (t.z - z) ** 2 < 30)) return
    const autumn = rand() < 0.1
    spots.push({
      x,
      z,
      r: rand(),
      s: rand(),
      size: 0.4 + rand() * 1.2, // 0.4 small → 1.6 big
      p: autumn ? Math.floor(rand() * 4) : 5 + Math.floor(rand() * 3),
    })
  }
  for (let g = 0; g < 100; g++) {
    const cx = ISLAND.cx + (rand() * 2 - 1) * ISLAND.a * 0.9
    const cz = ISLAND.cz + (rand() * 2 - 1) * ISLAND.b * 0.9
    const n = 6 + Math.floor(rand() * 9)
    for (let i = 0; i < n; i++) {
      const a = rand() * Math.PI * 2
      const d = Math.sqrt(rand()) * 24
      tryAdd(cx + Math.cos(a) * d, cz + Math.sin(a) * d)
    }
  }
  // tree lines hugging the circuit, like the picture
  for (let i = 0; i < 450; i++) {
    const u = rand()
    const p = circuit.getPointAt(u)
    const t = circuit.getTangentAt(u)
    const side = rand() < 0.5 ? 1 : -1
    const off = (20 + rand() * 10) * side
    tryAdd(p.x - t.z * off, p.z + t.x * off)
  }
  // an avenue down both sides of the road: a row every ~13 m, a staggered second row behind it
  // (light low-poly trees only, r ≥ 0.2, so the extra trees cost little to draw)
  const len = circuit.getLength()
  for (let m = 0; m < len; m += 13) {
    for (const side of [1, -1]) {
      for (const [row, shift] of [
        [18, 0],
        [26, 6.5],
      ]) {
        const u = ((m + shift) % len) / len
        const p = circuit.getPointAt(u)
        const t = circuit.getTangentAt(u)
        const off = (row + rand() * 3) * side
        const before = spots.length
        tryAdd(p.x - t.z * off, p.z + t.x * off)
        if (spots.length > before) spots[spots.length - 1].r = 0.2 + rand() * 0.8
      }
    }
  }
  return spots
}

/** Coconut palms: all along the coast, round the ponds and in a loose row beside the track */
export function palmSpots(seed = 27) {
  const rand = seededRandom(seed)
  const spots = []
  const tryAdd = (x, z, gap, opts) => {
    if (!isFree(x, z, opts)) return
    if (spots.some((t) => (t.x - x) ** 2 + (t.z - z) ** 2 < gap * gap)) return
    spots.push({ x, z, rot: rand() * Math.PI * 2, scale: 1.15 + rand() * 0.5, tall: rand() < 0.7 })
  }
  for (const [x, z] of coastline(0, 200)) {
    const k = 1 - (5 + rand() * 9) / Math.hypot(x - ISLAND.cx, z - ISLAND.cz)
    tryAdd(ISLAND.cx + (x - ISLAND.cx) * k, ISLAND.cz + (z - ISLAND.cz) * k, 7, { coast: 2, road: 13, pad: 3 })
  }
  for (const l of PONDS)
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + rand() * 0.4
      tryAdd(l.x + Math.cos(a) * (l.rx + 5), l.z + Math.sin(a) * (l.rz + 5), 5, { road: 13, pad: 3.5 })
    }
  const len = circuit.getLength()
  for (let m = 0; m < len; m += 20)
    for (const side of [1, -1]) {
      const p = circuit.getPointAt(m / len)
      const t = circuit.getTangentAt(m / len)
      const off = (17 + rand() * 3) * side
      tryAdd(p.x - t.z * off, p.z + t.x * off, 9, { road: 15 })
    }
  return spots
}

/**
 * Extra groves that fill the open lawns: mixed clumps of leafy trees and coconut palms.
 * taken: trees already planted. Only light tree models (r ≥ 0.2), so they cost little to draw.
 */
export function groveSpots(taken, seed = 41) {
  const rand = seededRandom(seed)
  const all = [...taken]
  const trees = []
  const palms = []
  const free = (x, z, gap) => isFree(x, z, { coast: 10, road: 17 }) && all.every((t) => (t.x - x) ** 2 + (t.z - z) ** 2 > gap * gap)
  for (let g = 0; g < 320; g++) {
    const cx = ISLAND.cx + (rand() * 2 - 1) * ISLAND.a * 0.95
    const cz = ISLAND.cz + (rand() * 2 - 1) * ISLAND.b * 0.95
    const palmy = rand() < 0.35
    const n = palmy ? 3 + Math.floor(rand() * 3) : 5 + Math.floor(rand() * 6)
    for (let i = 0; i < n; i++) {
      const a = rand() * Math.PI * 2
      const d = Math.sqrt(rand()) * (palmy ? 12 : 20)
      const x = cx + Math.cos(a) * d
      const z = cz + Math.sin(a) * d
      if (!free(x, z, palmy ? 5.5 : 5)) continue
      const spot = palmy
        ? { x, z, rot: rand() * Math.PI * 2, scale: 1 + rand() * 0.6, tall: rand() < 0.7 }
        : { x, z, r: 0.2 + rand() * 0.8, s: rand(), size: 0.7 + rand() * 1.1 }
      all.push(spot)
      ;(palmy ? palms : trees).push(spot)
    }
  }
  return { trees, palms }
}

// scatter for small props (bushes, rocks, flowers)
export function scatterFree(count, seed, opts) {
  const rand = seededRandom(seed)
  const out = []
  let tries = 0
  while (out.length < count && tries < count * 40) {
    tries++
    const x = ISLAND.cx + (rand() * 2 - 1) * ISLAND.a
    const z = ISLAND.cz + (rand() * 2 - 1) * ISLAND.b
    if (!isFree(x, z, opts)) continue
    out.push({ x, z, r: rand(), s: rand() })
  }
  return out
}
