import * as THREE from 'three'

// World size (ground is WORLD_SIZE x WORLD_SIZE, centred on origin)
export const WORLD_SIZE = 240
export const ROAD_WIDTH = 9

// Closed loop road the car will drive on later.
const points = [
  [0, 0, 60],
  [45, 0, 55],
  [70, 0, 25],
  [62, 0, -20],
  [30, 0, -35],
  [15, 0, -65],
  [-25, 0, -70],
  [-60, 0, -45],
  [-55, 0, -5],
  [-75, 0, 30],
  [-45, 0, 60],
].map(([x, y, z]) => new THREE.Vector3(x, y, z))

export const roadCurve = new THREE.CatmullRomCurve3(points, true, 'catmullrom', 0.5)

// Pre-sampled points used for distance checks when scattering objects
const samples = roadCurve.getSpacedPoints(400)

export function distanceToRoad(x, z) {
  let min = Infinity
  for (const p of samples) {
    const d = (p.x - x) ** 2 + (p.z - z) ** 2
    if (d < min) min = d
  }
  return Math.sqrt(min)
}

// Lake location (kept clear of trees)
export const LAKE = { x: 5, z: 5, radius: 22 }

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
