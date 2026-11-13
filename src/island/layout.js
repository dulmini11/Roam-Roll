import * as THREE from 'three'
import { seededRandom } from '../world/track'

/*
 * Island Circuit layout (x = east, z = south, y = up). Island top is y = 0, sea is below.
 * A figure-8 circuit: the track climbs onto a bridge and crosses over itself.
 *   main straight (east) → big turn 1 → rolling S-curves (west) → climb onto the bridge →
 *   high section → downhill to the far-west hairpin → back east at ground level,
 *   under the bridge → tight left onto the main straight.
 * Points are [x, z, height].
 */
export const ROAD_WIDTH = 13
export const SKIRT_SLOPE = 2.2 // embankment width per metre of height

const CIRCUIT_POINTS = [
  [-22, -55, 0], [0, -63, 0], [60, -64, 0], [140, -60, 0], // main straight
  [188, -42, 0], [210, -2, 1], [198, 42, 2], [165, 62, 2.5], // turn 1 (gently rising)
  [128, 50, 2], [100, 72, 1.5], [70, 56, 1], [40, 76, 0.6], [10, 62, 0.8], // rolling S-curves
  [-18, 42, 3.2], [-45, 15, 8.4], [-72, -10, 9], // up onto the bridge
  [-112, -34, 7.5], [-160, -50, 4.5], // high section, then downhill
  [-212, -46, 2], [-246, -12, 1], [-236, 30, 0.4], [-200, 50, 0], // far-west hairpin
  [-150, 60, 0], [-104, 46, 0], [-72, 30, 0], [-46, 12, 0], [-26, -6, 0], [-28, -34, 0], // under the bridge
]

export const circuit = new THREE.CatmullRomCurve3(
  CIRCUIT_POINTS.map(([x, z, y]) => new THREE.Vector3(x, y, z)),
  true,
  'centripetal'
)

// where the track crosses over itself; bridge parts are within BRIDGE_RADIUS of it
export const CROSSING = { x: -46, z: 13 }
export const BRIDGE_RADIUS = 34

const SAMPLES = circuit.getSpacedPoints(700)

// network of narrow service roads (open curves), like the access roads in the picture
const road = (pts) => new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal')
export const SERVICE_ROADS = [
  // ring road around the west and south
  road([[-30, -96], [-120, -88], [-205, -82], [-274, -40], [-292, 28], [-258, 94], [-180, 126], [-80, 132], [40, 132], [140, 138]]),
  // from the ring road to the main car park
  road([[-30, -96], [0, -112], [30, -124]]),
  // east side: car park → round the east end → joins the ring road in the south
  road([[170, -112], [232, -84], [262, -24], [260, 46], [232, 108], [186, 134], [140, 138]]),
  // little car park in the south-west
  road([[-130, 118], [-130, 126]]),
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
export const GRANDSTANDS = [
  { x0: 10, x1: 120, z0: -50, z1: -38, facing: 'north' },
  { x0: 60, x1: 112, z0: 88, z1: 100, facing: 'north' },
]
export const PARKING = { x0: 30, x1: 170, z0: -150, z1: -100 }
export const PARKING2 = { x0: -160, x1: -100, z0: 92, z1: 118 }
export const WHEEL = { x: 205, z: -118, r: 18 }
export const PONDS = [
  { x: 115, z: 2, rx: 24, rz: 15 },
  { x: -150, z: 6, rx: 15, rz: 10 },
  { x: -205, z: 4, rx: 9, rz: 7 },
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
  return spots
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
