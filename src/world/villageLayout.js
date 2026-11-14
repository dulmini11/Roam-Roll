import { roadCurve, scatter, seededRandom, distanceToRoad, ROAD_WIDTH, LAKE, WORLD_SIZE } from './track'

// colour boosts per house copy (r, g, b multipliers — above 1 brightens the model's dark wood)
const TINTS = [
  [1.9, 1.5, 1.2], // warm honey
  [1.1, 1.5, 2.2], // sky blue
  [1.3, 1.9, 1.2], // fresh green
  [2.1, 1.3, 1.5], // rose pink
  [2.0, 1.9, 1.6], // light sand
  [1.6, 1.3, 2.1], // lavender
  [2.2, 1.6, 1.0], // orange
]
const KINDS = [
  'house', 'cottage', 'wooden', 'house', 'cottage', 'medieval', 'house', 'cottage', 'wooden',
  'house', 'cottage', 'house', 'cottage', 'wooden', 'house', 'cottage', 'house', 'wooden',
]

const ROAD = roadCurve.getSpacedPoints(300)
// angle that turns a house's front (+Z) toward the nearest bit of road
function faceRoad(x, z) {
  let best = ROAD[0]
  let d = Infinity
  for (const p of ROAD) {
    const dd = (p.x - x) ** 2 + (p.z - z) ** 2
    if (dd < d) (d = dd), (best = p)
  }
  return Math.atan2(best.x - x, best.z - z)
}

// houses: spread out, clear of the road and lake, away from each other
export const HOUSE_SPOTS = (() => {
  const raw = scatter(120, 77, { roadGap: 16, lakeGap: 10, edge: 20 })
  const picked = []
  for (const s of raw) {
    if (picked.length >= KINDS.length) break
    if (picked.some((p) => Math.hypot(p.x - s.x, p.z - s.z) < 22)) continue
    picked.push(s)
  }
  return picked.map((s, i) => ({
    kind: KINDS[i],
    x: s.x,
    z: s.z,
    rot: faceRoad(s.x, s.z),
    color: TINTS[i % TINTS.length],
  }))
})()

// a few wells beside some of the houses
export const WELL_SPOTS = (() => {
  const rand = seededRandom(5)
  return HOUSE_SPOTS.filter((_, i) => i % 4 === 1).map((h) => {
    const a = h.rot + Math.PI / 2 + (rand() - 0.5) * 0.6
    return { kind: 'well', x: h.x + Math.sin(a) * 10, z: h.z + Math.cos(a) * 10, rot: rand() * Math.PI * 2 }
  })
})()

// keeps trees and grass off houses and wells
export function nearBuilding(x, z, gap = 9) {
  return HOUSE_SPOTS.some((h) => Math.hypot(h.x - x, h.z - z) < gap) || WELL_SPOTS.some((w) => Math.hypot(w.x - x, w.z - z) < 3)
}

// where the grass carpet may grow (precomputed on a 2 m grid so millions of checks stay fast)
const CELL = 2
const HALF = WORLD_SIZE / 2
const N = Math.ceil(WORLD_SIZE / CELL)
let clearGrid = null
export function grassClear(x, z) {
  if (!clearGrid) {
    clearGrid = new Uint8Array(N * N)
    for (let i = 0; i < N; i++)
      for (let j = 0; j < N; j++) {
        const cx = -HALF + (i + 0.5) * CELL
        const cz = -HALF + (j + 0.5) * CELL
        const ok =
          Math.abs(cx) < HALF - 3 &&
          Math.abs(cz) < HALF - 3 &&
          distanceToRoad(cx, cz) > ROAD_WIDTH / 2 + 3 &&
          Math.hypot(cx - LAKE.x, cz - LAKE.z) > LAKE.radius + 3.5 &&
          !nearBuilding(cx, cz, 6.5)
        clearGrid[i * N + j] = ok ? 1 : 0
      }
  }
  const i = Math.floor((x + HALF) / CELL)
  const j = Math.floor((z + HALF) / CELL)
  return i >= 0 && j >= 0 && i < N && j < N && clearGrid[i * N + j] === 1
}
