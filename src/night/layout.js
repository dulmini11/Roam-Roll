import * as THREE from 'three'
import { seededRandom } from '../world/track'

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
        if (kind === 'office' && near < 50 && Math.min(dx, dz) > near) kind = set() // by the track, never show its blank back
        out.push({ kind, x, z, face, size: half / 2 - 1.5, rot: Math.floor(rand() * 4) * (Math.PI / 2), r: rand(), near })
      }
    }
  // heavy models are capped (each copy is 40-50k triangles); extra ones become light towers or offices
  const caps = { london: 8, block: 12, tokyo: 30, office: 160 }
  const used = {}
  for (const l of out) {
    const k = l.kind.split(':')[0]
    if (caps[k] !== undefined && (used[k] = (used[k] ?? 0) + 1) > caps[k]) l.kind = 'tower'
  }
  // spare lots: every other tower becomes an office (light model), so the skyline isn't one repeated tower
  let flip = 0
  for (const l of out)
    if (l.kind === 'tower' && flip++ % 2 && (used.office = (used.office ?? 0) + 1) <= caps.office) l.kind = 'office'
  return out
}

// neon signs on building fronts facing the track
export function neonSigns(seed = 2) {
  const rand = seededRandom(seed)
  const colors = ['#ff2e88', '#00e5ff', '#a855f7', '#ffb703', '#22ff88', '#ff4d4d']
  const out = []
  const pts = track.getSpacedPoints(160)
  for (const p of pts) {
    if (rand() < 0.45) continue
    const t = track.getTangentAt(pts.indexOf(p) / pts.length)
    const len = Math.hypot(t.x, t.z)
    const side = rand() < 0.5 ? 1 : -1
    const off = (ROAD_WIDTH / 2 + 5.4) * side // just in front of the building faces
    out.push({
      x: p.x - (t.z / len) * off,
      z: p.z + (t.x / len) * off,
      y: 7 + rand() * 9,
      w: 3 + rand() * 3.5,
      h: 0.7 + rand() * 0.9,
      rot: Math.atan2(t.x, t.z) + (side > 0 ? -Math.PI / 2 : Math.PI / 2),
      color: colors[Math.floor(rand() * colors.length)],
    })
  }
  return out
}
