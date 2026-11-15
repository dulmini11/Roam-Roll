import * as THREE from 'three'

// World size (ground is WORLD_SIZE x WORLD_SIZE, centred on origin)
export const WORLD_SIZE = 196 // compact village: less empty space
export const ROAD_WIDTH = 9

// the road layout below is drawn for a bigger map and scaled down to fit the compact village
const ROAD_SCALE = 0.8

// Closed loop road the car will drive on later: a long, winding lap around the whole village
// (S-bends in the south, a wiggle along the east, a hairpin and sweepers in the north, a chicane in the west).
const points = [
  [0, 0, 62], [30, 0, 82], [60, 0, 72], [76, 0, 46], // south S-bend
  [96, 0, 20], [84, 0, -8], [100, 0, -40], // east wiggle
  [82, 0, -76], [52, 0, -92], [30, 0, -62], // north-east hairpin
  [4, 0, -50], [-20, 0, -86], [-56, 0, -96], [-88, 0, -70], // northern sweepers
  [-70, 0, -40], [-98, 0, -14], // west chicane
  [-100, 0, 26], [-74, 0, 50], [-92, 0, 80], [-56, 0, 96], [-26, 0, 76], // south-west curves
].map(([x, y, z]) => new THREE.Vector3(x, y, z).multiplyScalar(ROAD_SCALE))

export const roadCurve = new THREE.CatmullRomCurve3(points, true, 'catmullrom', 0.5)

// Pre-sampled points used for distance checks when scattering objects
const samples = roadCurve.getSpacedPoints(800)

export function distanceToRoad(x, z) {
  let min = Infinity
  for (const p of samples) {
    const d = (p.x - x) ** 2 + (p.z - z) ** 2
    if (d < min) min = d
  }
  return Math.sqrt(min)
}

// Lake location (kept clear of trees)
export const LAKE = { x: 4, z: 4, radius: 18 }

// Deterministic random so the world looks the same every reload
export function seededRandom(seed = 1) {
  let s = seed >>> 0
  return () => {
    s += 0x6d2b79f5
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// Scatter `count` points that stay away from road, lake and world edge
export function scatter(count, seed, { roadGap = 8, lakeGap = 4, edge = 10 } = {}) {
  const rand = seededRandom(seed)
  const half = WORLD_SIZE / 2 - edge
  const out = []
  let tries = 0
  while (out.length < count && tries < count * 50) {
    tries++
    const x = (rand() * 2 - 1) * half
    const z = (rand() * 2 - 1) * half
    if (distanceToRoad(x, z) < roadGap) continue
    if (Math.hypot(x - LAKE.x, z - LAKE.z) < LAKE.radius + lakeGap) continue
    out.push({ x, z, r: rand(), s: rand() })
  }
  return out
}
