import * as THREE from 'three'
import { seededRandom } from '../world/track'

/*
 * Downtown Speedway (x = east, z = south). A "roval": a big oval speedway combined with a
 * twisty infield road course, set in the middle of a town. Everything is flat at y = 0.
 *   front straight (east) → wide oval turns 1-2 → back straight → dive into the infield
 *   (chicane, hairpin, esses) → rejoin the oval at turns 3-4 → front straight.
 */
export const ROAD_WIDTH = 14

const POINTS = [
  [-120, 72], [0, 74], [120, 72], // front straight
  [168, 56], [186, 0], [168, -56], // oval turns 1-2
  [120, -72], [40, -74], // back straight
  [8, -60], [18, -36], [-8, -18], // infield chicane
  [-40, -30], [-62, -8], [-44, 16], // infield hairpin
  [-74, 32], [-110, 14], [-120, -26], // infield esses
  [-150, -58], [-182, -36], [-188, 12], [-168, 54], // rejoin the oval at turns 3-4
]

export const track = new THREE.CatmullRomCurve3(
  POINTS.map(([x, z]) => new THREE.Vector3(x, 0, z)),
  true,
  'centripetal'
)

const SAMPLES = track.getSpacedPoints(600)
export function distanceToTrack(x, z) {
  let min = Infinity
  for (const p of SAMPLES) {
    const d = (p.x - x) ** 2 + (p.z - z) ** 2
    if (d < min) min = d
  }
  return Math.sqrt(min)
}

// the town spreads around the speedway; the camera is kept inside TOWN
// buildings reach well past where the camera may go, so every view ends in town, never empty ground
export const TOWN = { x0: -480, x1: 480, z0: -360, z1: 360 }
// the speedway grounds (grass, stands) — no city blocks inside this oval-ish area
export const GROUNDS = { rx: 245, rz: 135 }
export const inGrounds = (x, z) => (x / GROUNDS.rx) ** 2 + (z / GROUNDS.rz) ** 2 < 1

// city street grid: streets every BLOCK metres in both directions
export const BLOCK = 60
export const STREET = 12

// grandstands beside the track: centre, length, which way the seats face
export const STANDS = [
  { x: 0, z: 100, length: 180, face: 'north' }, // along the front straight
  { x: 60, z: -100, length: 120, face: 'south' }, // along the back straight
  { x: 214, z: 0, length: 90, face: 'west', alongZ: true }, // outside turns 1-2
]

/*
 * The building set in public/models/town/buildings.glb, real sizes in metres:
 * w = along the street, d = depth, roof = height of the flat roof. Fronts face +Z.
 */
export const KIT = {
  deco_small: { w: 14.4, d: 15.1, roof: 17.8 },
  deco_low: { w: 10.5, d: 11, roof: 12.6 },
  stone: { w: 16, d: 20, roof: 22.5 },
  brick: { w: 9.9, d: 17, roof: 13.8 },
  pink_shop: { w: 18, d: 49.3, roof: 20.8, sz: 0.42 }, // very deep model: shortened to fit half a block
  blue_shop: { w: 18, d: 49.3, roof: 25.2, sz: 0.42 },
  bank: { w: 8.9, d: 15.7, roof: 38.8, crown: true },
  beige_tower: { w: 21.1, d: 10.2, roof: 52 },
  ribs: { w: 42.1, d: 14.3, roof: 29.3 },
  condo: { w: 44.2, d: 26.6, roof: 53.4 },
  office: { w: 30, d: 45, roof: 35.2 },
  glass: { w: 55.7, d: 32.2, roof: 75.1, s: 0.78, crown: true },
  apart: { w: 51.9, d: 32.6, roof: 74.6, s: 0.82 },
  tower_step: { w: 40.1, d: 49, roof: 170.4, s: 0.78, crown: true },
  tower_round: { w: 50.5, d: 21.9, roof: 144.9, s: 0.8, crown: true },
  tower_grey: { w: 53.3, d: 46.1, roof: 111.1, s: 0.8 },
}
const LOW = ['deco_small', 'deco_low', 'stone', 'brick', 'pink_shop', 'blue_shop', 'deco_small', 'stone', 'pink_shop', 'blue_shop']
const MID = [...LOW, 'bank', 'beige_tower', 'bank']
const HIGH = ['glass', 'apart', 'tower_grey', 'tower_step', 'tower_round']

// does a city block (by its centre) reach into the speedway grounds?
const touchesGrounds = (cx, cz) => {
  const h = BLOCK / 2 - STREET / 2
  const x = Math.max(0, Math.abs(cx) - h)
  const z = Math.max(0, Math.abs(cz) - h)
  return (x / (GROUNDS.rx + 5)) ** 2 + (z / (GROUNDS.rz + 5)) ** 2 < 1
}

/** Blocks cut by the speedway wall are left as small green parks */
export function parks() {
  const out = []
  for (let x = TOWN.x0 + BLOCK / 2; x < TOWN.x1; x += BLOCK)
    for (let z = TOWN.z0 + BLOCK / 2; z < TOWN.z1; z += BLOCK) if (touchesGrounds(x, z) && !inGrounds(x, z)) out.push({ x, z })
  return out
}

/** Buildings on every city block outside the speedway grounds: { kind, x, z, rot, sx, sy, sz } */
export function buildings(seed = 4) {
  const rand = seededRandom(seed)
  const pick = (list) => list[Math.floor(rand() * list.length)]
  const out = []
  const put = (kind, x, z, rot, stretch = 1) => {
    const k = KIT[kind]
    const s = k.s ?? 1
    out.push({ kind, x, z, rot, sx: s, sy: s * stretch, sz: s * (k.sz ?? 1), r: rand() })
  }
  // depth of a building once scaled
  const depth = (kind) => KIT[kind].d * (KIT[kind].s ?? 1) * (KIT[kind].sz ?? 1)
  for (let bx = TOWN.x0; bx < TOWN.x1; bx += BLOCK) {
    for (let bz = TOWN.z0; bz < TOWN.z1; bz += BLOCK) {
      const cx = bx + BLOCK / 2
      const cz = bz + BLOCK / 2
      // keep the speedway (and a margin) clear
      if (touchesGrounds(cx, cz)) continue
      // the further from the track, the taller the town gets (downtown at the edges)
      const far = Math.min(1, Math.hypot(cx / TOWN.x1, cz / TOWN.z1))
      const half = BLOCK / 2 - STREET / 2 - 3 // building line, 3 m of pavement in front
      // nothing tall in front of the opening view (camera at 180, 300)
      const open = Math.hypot(cx - 170, cz - 260) < 190
      const roll = open ? 0.5 : rand()
      if (roll < Math.max(0, far - 0.62) * 1.1) {
        // one tall building alone on its plaza
        put(pick(HIGH), cx, cz, rand() < 0.5 ? 0 : Math.PI, 0.85 + rand() * 0.25)
        continue
      }
      if (roll > 0.9) {
        const side = rand() < 0.5 ? 1 : -1
        put('office', cx - side * 6, cz, rand() < 0.5 ? 0 : Math.PI, 0.7 + rand() * 0.4)
        put('brick', cx + side * 15.5, cz + half - 8.5, 0)
        put('deco_low', cx + side * 15.5, cz - half + 5.5, Math.PI)
        continue
      }
      // otherwise two rows of neighbours, back to back, each facing its own street
      const wide = !open && far > 0.6 && rand() < 0.28
      for (const face of [1, -1]) {
        const rot = face > 0 ? 0 : Math.PI
        const line = (kind) => cz + face * (half - depth(kind) / 2)
        if (wide && face > 0) {
          put('condo', cx, line('condo'), rot, 0.6 + rand() * 0.45)
          continue
        }
        if (wide || rand() < 0.14) {
          put('ribs', cx, line('ribs'), rot, 0.7 + rand() * 0.3)
          continue
        }
        // fill the street front with buildings until no more fit, then centre the row
        const row = []
        let used = 0
        for (let tries = 0; tries < 12; tries++) {
          const kind = pick(far > 0.55 && !open ? MID : LOW)
          if (used + KIT[kind].w > half * 2) continue
          if (row[row.length - 1] === kind) continue
          row.push(kind)
          used += KIT[kind].w + 0.3
        }
        let x = cx - used / 2
        for (const kind of row) {
          put(kind, x + KIT[kind].w / 2, line(kind), rot, 0.92 + rand() * 0.16)
          x += KIT[kind].w + 0.3
        }
      }
    }
  }
  return out
}

/** Trees and lamp posts along the city sidewalks */
export function streetSpots(seed = 9) {
  const rand = seededRandom(seed)
  const trees = []
  const lamps = []
  for (let bx = TOWN.x0; bx <= TOWN.x1; bx += BLOCK)
    for (let z = TOWN.z0 + 7.5; z < TOWN.z1; z += 15) {
      // nothing standing on the cross streets or their zebra crossings
      if (Math.abs(((z - TOWN.z0 + BLOCK / 2) % BLOCK) - BLOCK / 2) < STREET / 2 + 5) continue
      for (const side of [-1, 1]) {
        const x = bx + side * (STREET / 2 + 1.2)
        if ((x / (GROUNDS.rx + 20)) ** 2 + (z / (GROUNDS.rz + 20)) ** 2 < 1) continue
        if (rand() < 0.5) trees.push({ x, z, r: rand(), s: rand() })
        else if (rand() < 0.5) lamps.push({ x, z, rot: side > 0 ? -Math.PI / 2 : Math.PI / 2 })
      }
    }
  return { trees, lamps }
}
