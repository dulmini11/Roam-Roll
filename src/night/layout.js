import * as THREE from 'three'
import { seededRandom } from '../world/track'
import { facadeFor } from './facades'

/*
 * Neon Nights (x = east, z = south): a night street circuit through a city grid.
 * The track runs along city streets (every BLOCK metres) with rounded 90° corners,
 * and buildings line it on both sides, like a real city street race.
 */
export const BLOCK = 72 // distance between street centre lines
export const STREET = 14 // normal city street width
export const ROAD_WIDTH = 13 // race track width
export const CITY = { x0: -504, x1: 504, z0: -432, z1: 432 }

// corners of the lap, on street crossings (multiples of BLOCK)
const CORNERS = [
  [0, 144], [216, 144], [216, -72], [72, -72], [72, -216],
  [-144, -216], [-144, 0], [-288, 0], [-288, 144],
]

// round every 90° corner: add points a little before and after each corner
function rounded(corners, r) {
  const out = []
  corners.forEach((c, i) => {
    const prev = corners[(i - 1 + corners.length) % corners.length]
    const next = corners[(i + 1) % corners.length]
    const toward = (a, b, d) => {
      const len = Math.hypot(b[0] - a[0], b[1] - a[1])
      return [a[0] + ((b[0] - a[0]) / len) * d, a[1] + ((b[1] - a[1]) / len) * d]
    }
    out.push(toward(c, prev, r), toward(c, prev, r * 0.35), toward(c, next, r * 0.35), toward(c, next, r))
  })
  return out
}

export const track = new THREE.CatmullRomCurve3(
  rounded(CORNERS, 22).map(([x, z]) => new THREE.Vector3(x, 0, z)),
  true,
  'centripetal'
)

const SAMPLES = track.getSpacedPoints(800)
export function distanceToTrack(x, z) {
  let min = Infinity
  for (const p of SAMPLES) {
    const d = (p.x - x) ** 2 + (p.z - z) ** 2
    if (d < min) min = d
  }
  return Math.sqrt(min)
}

// streets the track uses (so buildings and kerb-side decoration keep clear of them)
export const onTrackStreet = (x, z) => distanceToTrack(x, z) < ROAD_WIDTH / 2 + 6

/**
 * One building lot per block quarter. Each lot gets a building "kind":
 * set:<name> (city set), tower (tall glowing tower), tokyo, london, block (night city block).
 * Near the track: low/mid shops and housing; further out: towers (a skyline).
 */
const SET_NAMES = ['LM_Paramount1', 'Filler_GunShop', 'LM_Liquor', 'Filler_Housing', 'LM_Clinic2', 'Projects', 'LM_Laundrette', 'FFactory', 'LM_PawnShop1', 'group84']

export function lots(seed = 6) {
  const rand = seededRandom(seed)
  const out = []
  for (let bx = CITY.x0; bx < CITY.x1; bx += BLOCK)
    for (let bz = CITY.z0; bz < CITY.z1; bz += BLOCK) {
      const inner = BLOCK - STREET - 4 // usable block width between the streets
      const half = inner / 2
      for (const [ox, oz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        const x = bx + BLOCK / 2 + (ox * half) / 2
        const z = bz + BLOCK / 2 + (oz * half) / 2
        const near = distanceToTrack(x, z)
        if (near < 21) continue // building edge stays clear of the track walls
        const far = Math.min(1, Math.hypot(x / CITY.x1, z / CITY.z1))
        let kind
        const r = rand()
        const set = () => `set:${SET_NAMES[Math.floor(rand() * SET_NAMES.length)]}`
        // a mix of every model, so no two streets look alike
        if (near < 50) kind = r < 0.5 ? set() : r < 0.8 ? 'office' : 'london'
        else if (far > 0.55) kind = r < 0.3 ? 'tower' : r < 0.5 ? 'tokyo' : r < 0.75 ? 'office' : r < 0.9 ? 'block' : 'london'
        else kind = r < 0.3 ? set() : r < 0.55 ? 'office' : r < 0.72 ? 'tower' : r < 0.86 ? 'london' : 'block'
        // office fronts face whichever of the lot's two streets is closer to the track
        const dx = distanceToTrack(x + ox * 20, z)
        const dz = distanceToTrack(x, z + oz * 20)
        const face = dx < dz ? (-ox * Math.PI) / 2 : oz > 0 ? Math.PI : 0
        const facesTrack = Math.min(dx, dz) < near
        if (kind === 'office' && near < 50 && !facesTrack) kind = set() // by the track, never show its blank back
        out.push({ kind, x, z, face, facesTrack, size: half / 2 - 1.5, rot: Math.floor(rand() * 4) * (Math.PI / 2), r: rand(), near })
      }
    }
  // heavy models are capped (each copy is 40-50k triangles); extra ones become light towers or offices
  const caps = { london: 8, block: 12, tokyo: 30, office: 160 }
  const used = {}
  for (const l of out) {
    const k = l.kind.split(':')[0]
    if (caps[k] !== undefined && (used[k] = (used[k] ?? 0) + 1) > caps[k]) l.kind = 'tower'
  }
  // six big wall-mural buildings right by the track, front facing it, spread around the circuit
  const murals = []
  for (const l of out) {
    if (murals.length >= MURAL_ADS.length || l.near > 40 || !l.facesTrack) continue
    if (murals.some((m) => Math.hypot(m.x - l.x, m.z - l.z) < 220)) continue
    l.kind = `mural:${MURAL_ADS[murals.length]}`
    murals.push(l)
  }
  // spare lots: every other tower becomes an office (light model), so the skyline isn't one repeated tower
  let flip = 0
  for (const l of out)
    if (l.kind === 'tower' && flip++ % 2 && (used.office = (used.office ?? 0) + 1) <= caps.office) l.kind = 'office'
  // realistic buildings take over everywhere, except the murals and some of the lit towers in the skyline
  let towers = 0
  for (const l of out) {
    if (l.kind.startsWith('mural:')) continue
    if (l.kind === 'tower' && l.near >= 70 && towers++ % 3 === 0) continue
    l.kind = `real:${facadeFor(l.near, l.r)}`
  }
  return out
}

export const MURAL_ADS = ['beauty', 'immersive', 'beauty', 'burger', 'beauty', 'popsicle']

// Billboards: the ads, each three times, all on one side of the track (the left), on straights between the lamps
export const ADS = ['popsicle', 'tea', 'code', 'immersive', 'react', 'burger', 'drink']
export function billboardSpots(s) {
  const straight = (i) => {
    for (let k = -10; k <= 10; k++) if (Math.abs(s.curv[(i + k + s.n) % s.n]) > 0.004) return false
    return true
  }
  // halfway between two lamps, on a straight
  const free = []
  for (let i = 5; i < s.n; i += 10) if (straight(i)) free.push(i)
  const count = ADS.length * 3
  const gap = (a, b) => Math.min(Math.abs(a - b), s.n - Math.abs(a - b))
  const chosen = []
  for (let k = 0; k < count; k++) {
    const want = (k * s.n) / count
    const pick = free
      .filter((i) => chosen.every((c) => gap(c, i) >= 18))
      .sort((a, b) => gap(a, want) - gap(b, want))[0]
    if (pick !== undefined) chosen.push(pick)
  }
  chosen.sort((a, b) => a - b)
  return chosen.map((i, k) => {
    const p = s.pts[i]
    const sd = s.sides[i]
    const off = 10.4
    return { ad: ADS[k % ADS.length], i, x: p.x + sd.x * off, z: p.z + sd.y * off, rot: Math.atan2(-sd.x, -sd.y) }
  })
}
