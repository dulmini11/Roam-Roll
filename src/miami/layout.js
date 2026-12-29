import * as THREE from 'three'
import lap from './lap.json'
import { sampleCurve } from '../island/Circuit'
import { seededRandom } from '../world/track'
import { KIT } from '../town/layout'

/*
 * Location 06 (x = east, z = south, metres): a long, thin seaside city. The sea lies along its east side,
 * behind a beach and a promenade, and a canal cuts it in two, so the lap crosses two bridges.
 *   start (north-east) → south down the avenue → over the bridge → the southern loop
 *   → back north over the second bridge → round the top → start. About 6.2 km.
 * lap.json is the road's centre line. Everything else is placed round it here.
 */
export const ROAD_WIDTH = 26
export const PATH = 19 // from the road's centre to the far edge of the pavement
export const GROUND = -0.3 // height of the city's ground, just under the road
export const WATER = -5.2

export const track = new THREE.CatmullRomCurve3(
  lap.map(([x, y, z]) => new THREE.Vector3(x, y, z)),
  true,
  'centripetal'
)

const N = 1600
export const samples = sampleCurve(track, N, true, { bridges: false })
export const STEP = track.getLength() / N // metres between samples
const every = Array.from({ length: N / 4 }, (_, i) => samples.pts[i * 4])

/** Distance to the middle of the road */
export function toRoad(x, z) {
  let min = Infinity
  for (const p of every) {
    const d = (p.x - x) ** 2 + (p.z - z) ** 2
    if (d < min) min = d
  }
  return Math.sqrt(min)
}

export const EDGE = { west: -860, north: -1360, south: 1980 }
export const CANAL = { z0: 212, z1: 292 }

// the shore follows the eastern side of the lap, smoothly
const SHORE_STEP = 20
const SHORE = (() => {
  const rows = []
  for (let z = EDGE.north; z <= EDGE.south; z += SHORE_STEP) {
    const zz = Math.min(1560, Math.max(-960, z))
    let x = -Infinity
    for (const p of every) if (Math.abs(p.z - zz) < 90) x = Math.max(x, p.x)
    rows.push(x)
  }
  return rows.map((_, i) => {
    let sum = 0
    for (let k = -8; k <= 8; k++) sum += rows[Math.min(rows.length - 1, Math.max(0, i + k))]
    return Math.max(sum / 17, rows[i] - 14) + 92
  })
})()
/** x of the sea wall at a given z */
export function shore(z) {
  const f = Math.min(SHORE.length - 1.001, Math.max(0, (z - EDGE.north) / SHORE_STEP))
  const i = Math.floor(f)
  return SHORE[i] + (SHORE[i + 1] - SHORE[i]) * (f - i)
}
export const overCanal = (z, pad = 0) => z > CANAL.z0 - pad && z < CANAL.z1 + pad
export const PROMENADE = 16 // width, inside the sea wall

// ---- lots: turned rectangles { x, z, w, d, rot }, front (+Z before turning) towards the road
const corners = (r) => {
  const c = Math.cos(r.rot)
  const s = Math.sin(r.rot)
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => {
    const u = (a * r.w) / 2
    const v = (b * r.d) / 2
    return [r.x + u * c + v * s, r.z - u * s + v * c]
  })
}
function overlap(a, b) {
  const reach = (Math.hypot(a.w, a.d) + Math.hypot(b.w, b.d)) / 2
  if ((a.x - b.x) ** 2 + (a.z - b.z) ** 2 > reach * reach) return false
  for (const r of [a, b])
    for (const t of [r.rot, r.rot + Math.PI / 2]) {
      const ax = Math.cos(t)
      const az = -Math.sin(t)
      const span = (q) => {
        const v = q.c.map(([x, z]) => x * ax + z * az)
        return [Math.min(...v), Math.max(...v)]
      }
      const [a0, a1] = span(a)
      const [b0, b1] = span(b)
      if (a1 < b0 || b1 < a0) return false
    }
  return true
}

function onLand(r, pad, seaPad) {
  return r.c.every(([x, z]) => x < shore(z) - seaPad && x > EDGE.west + pad && z > EDGE.north + pad && z < EDGE.south - pad && !overCanal(z, pad))
}
function clearOfRoad(r, room) {
  const far = Math.hypot(r.w, r.d) / 2
  const mid = toRoad(r.x, r.z)
  if (mid > far + room) return true
  if (mid < room) return false
  // along the four sides, every few metres
  return r.c.every(([x, z], i) => {
    const [x2, z2] = r.c[(i + 1) % 4]
    const n = Math.ceil(Math.hypot(x2 - x, z2 - z) / 6)
    for (let k = 0; k < n; k++) if (toRoad(x + ((x2 - x) * k) / n, z + ((z2 - z) * k) / n) < room) return false
    return true
  })
}

// ---- buildings: this city's own kinds, and some shared with Downtown (sizes in town/layout.js)
export const OWN_KIT = {
  deco_curve: { w: 24, d: 16, roof: 15.7 },
  deco_fin: { w: 17, d: 15, roof: 12 },
  deco_grand: { w: 32, d: 17, roof: 19.4 },
  hotel: { w: 46, d: 18, roof: 61 },
  hotel_oval: { w: 48, d: 21, roof: 75 },
  glass_fins: { w: 34, d: 32, roof: 116 },
  sail: { w: 46, d: 28, roof: 152 },
}
export const kitOf = (kind) => OWN_KIT[kind] ?? KIT[kind]
const DECO = ['deco_curve', 'deco_fin', 'deco_grand', 'deco_curve', 'deco_fin', 'deco_small', 'deco_low']
const MIXED = ['hotel', 'deco_grand', 'blue_shop', 'hotel_oval', 'condo', 'stone', 'deco_curve', 'office', 'pink_shop', 'hotel']
const TALL = ['glass_fins', 'sail', 'hotel_oval', 'glass', 'tower_round', 'tower_step', 'apart', 'hotel']
const BACK = ['condo', 'apart', 'ribs', 'glass_fins', 'office', 'hotel', 'tower_grey', 'tower_round', 'deco_grand', 'blue_shop', 'sail', 'stone', 'tower_step']

const PASTEL = ['#ffd9cd', '#c4efe6', '#fff0c2', '#d3e3ff', '#ffe0ee', '#ffffff', '#e4f7d4']
const CALM = ['#ffffff', '#fff6ea', '#eef4fb', '#f6efe2']

function plan() {
  const rand = seededRandom(23)
  const pick = (list) => list[Math.floor(rand() * list.length)]
  const taken = []
  const out = { buildings: [], streets: [], parks: [] }
  const fits = (r, { room = PATH + 0.6, seaPad = PROMENADE + 1, pad = 4 } = {}) => {
    r.c = corners(r)
    return onLand(r, pad, seaPad) && clearOfRoad(r, room) && !taken.some((t) => overlap(r, t))
  }
  // a lot beside the road at sample i; off = from the road's centre to the lot's front
  const beside = (i, side, w, d, off) => {
    const p = samples.pts[i % N]
    const v = samples.sides[i % N]
    const o = side * (off + d / 2)
    return { i: i % N, side, x: p.x + v.x * o, z: p.z + v.y * o, w, d, rot: Math.atan2(-v.x * side, -v.y * side) }
  }
  const seaward = (i, side) => {
    const p = samples.pts[i % N]
    const v = samples.sides[i % N]
    return v.x * side > 0.6 && shore(p.z) - p.x < 150
  }

  // side streets first, then small parks: buildings fill what is left
  for (const side of [1, -1])
    for (let i = 14; i < N - 10; i += Math.round((130 + rand() * 70) / STEP)) {
      if (Math.abs(samples.curv[i]) > 0.02) continue
      const p = samples.pts[i]
      const long = seaward(i, side) ? Math.max(20, shore(p.z) - p.x - PATH - PROMENADE - 6) : 120
      const r = beside(i, side, 15, long, PATH)
      if (!fits(r, { room: PATH - 1 })) continue
      taken.push(r)
      out.streets.push(r)
    }
  for (let i = 40; i < N; i += 88) {
    const side = rand() < 0.5 ? 1 : -1
    const r = beside(i, side, 64, 38, PATH + 1)
    if (!fits(r)) continue
    taken.push(r)
    out.parks.push(r)
  }

  const put = (kind, r, tall = 1) => {
    taken.push(r)
    const deco = kind.startsWith('deco')
    out.buildings.push({ kind, x: r.x, y: GROUND, z: r.z, rot: r.rot, scale: [1, tall, 1], color: pick(deco ? PASTEL : CALM) })
  }
  // the fronts along the road
  for (const side of [1, -1]) {
    let at = 6
    while (at < N - 4) {
      const sea = seaward(at, side)
      const p = samples.pts[at]
      // long open stretches where the beach can be seen from the car
      if (sea && Math.sin(p.z / 105) > -0.1) {
        at += 6
        continue
      }
      const roll = rand()
      const south = p.z > 330
      const list = sea ? DECO : south ? (roll < 0.62 ? DECO : MIXED) : roll < 0.25 ? DECO : roll < 0.7 ? MIXED : TALL
      let step = 2
      for (let tries = 0; tries < 5; tries++) {
        const kind = pick(list)
        const k = kitOf(kind)
        const half = Math.ceil(k.w / 2 / STEP)
        const r = beside(at + half, side, k.w + 0.6, k.d, PATH + 1.2 + (k.roof > 55 ? 3 : 0))
        if (!fits(r)) continue
        put(kind, r, 0.94 + rand() * 0.12)
        step = half * 2 + (rand() < 0.35 ? 2 : 0)
        break
      }
      at += step
    }
  }
  // the blocks behind: turned like the nearest piece of road, taller towards the middle of town
  for (let z = EDGE.north + 40; z < EDGE.south - 40; z += 44)
    for (let x = EDGE.west + 40; x < shore(z) - 30; x += 46) {
      const px = x + (rand() - 0.5) * 14
      const pz = z + (rand() - 0.5) * 14
      const away = toRoad(px, pz)
      if (away > 330) continue
      const kind = pick(away < 55 ? MIXED : BACK)
      const k = kitOf(kind)
      const r = { x: px, z: pz, w: k.w + 5, d: k.d + 5, rot: (Math.round(rand() * 3) * Math.PI) / 2 }
      if (fits(r, { room: PATH + 5, seaPad: 34 })) put(kind, r, 0.75 + rand() * 0.45)
    }
  return out
}

let cached
/** { buildings, streets, parks }, worked out once */
export const city = () => (cached ??= plan())

const inLot = (list, x, z, pad) =>
  list.some((r) => {
    const dx = x - r.x
    const dz = z - r.z
    const c = Math.cos(r.rot)
    const s = Math.sin(r.rot)
    return Math.abs(dx * c - dz * s) < r.w / 2 + pad && Math.abs(dx * s + dz * c) < r.d / 2 + pad
  })

/** Cars parked along the side streets: { x, y, z, rot, r } (r picks the model) */
export function parkedCars() {
  const rand = seededRandom(9)
  const out = []
  for (const r of city().streets)
    for (const side of [-1, 1])
      for (let v = r.d / 2 - 9; v > -r.d / 2 + 4; v -= 6.2) {
        if (rand() < 0.42) continue
        const u = side * (r.w / 2 - 2)
        const c = Math.cos(r.rot)
        const s = Math.sin(r.rot)
        out.push({ x: r.x + u * c + v * s, y: GROUND + 0.1, z: r.z - u * s + v * c, rot: r.rot + (side > 0 ? 0 : Math.PI), r: rand() })
      }
  return out
}

/** Palms, trees, lamps and hedges along the pavements, the promenade and in the parks */
export function greenery() {
  const rand = seededRandom(77)
  const { streets, parks } = city()
  const palms = []
  const trees = []
  const lamps = []
  const hedges = []
  const palm = (x, z, scale, tall) => palms.push({ x, y: GROUND, z, rot: rand() * 6.28, scale, tall })
  for (const side of [1, -1])
    for (let i = 2; i < N; i += 3) {
      const p = samples.pts[i]
      const v = samples.sides[i]
      const at = (off) => [p.x + v.x * side * off, p.z + v.y * side * off]
      const [x, z] = at(16.6)
      if (overCanal(z, 8) || inLot(streets, x, z, 4.5)) continue
      const k = (i - 2) / 3
      if (k % 4 === 0) {
        const [lx, lz] = at(14.2)
        lamps.push({ x: lx, y: p.y, z: lz, rot: Math.atan2(-v.x * side, -v.y * side) })
      } else if (k % 2 === 0) palm(x, z, 0.95 + rand() * 0.35, rand() < 0.85)
      else if (Math.abs(samples.curv[i]) < 0.03 && rand() < 0.7) hedges.push({ x, y: p.y + 0.15, z, rot: Math.atan2(v.x, v.y), len: 6.4 })
    }
  for (let z = EDGE.north + 30; z < EDGE.south - 20; z += 19) {
    if (overCanal(z, 10)) continue
    palm(shore(z) - 4 - rand() * 2, z + rand() * 5, 1.05 + rand() * 0.45, true)
    if (rand() < 0.5) palm(shore(z) - PROMENADE + 1, z + 9, 0.9 + rand() * 0.4, rand() < 0.6)
  }
  for (const r of parks)
    for (let k = 0; k < 13; k++) {
      const u = (rand() - 0.5) * (r.w - 8)
      const w = (rand() - 0.5) * (r.d - 8)
      const x = r.x + u * Math.cos(r.rot) + w * Math.sin(r.rot)
      const z = r.z - u * Math.sin(r.rot) + w * Math.cos(r.rot)
      if (k % 3) trees.push({ x, z, r: 0.2 + rand() * 0.8, s: rand(), size: 0.7 + rand() * 0.9 })
      else palm(x, z, 0.9 + rand() * 0.5, rand() < 0.5)
    }
  return { palms, trees, lamps, hedges }
}
