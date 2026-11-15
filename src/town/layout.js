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

/** Buildings on every city block outside the speedway grounds */
export function buildings(seed = 4) {
  const rand = seededRandom(seed)
  const out = []
  for (let bx = TOWN.x0; bx < TOWN.x1; bx += BLOCK) {
    for (let bz = TOWN.z0; bz < TOWN.z1; bz += BLOCK) {
      // usable block area between the streets
      const x0 = bx + STREET / 2 + 2
      const x1 = bx + BLOCK - STREET / 2 - 2
      const z0 = bz + STREET / 2 + 2
      const z1 = bz + BLOCK - STREET / 2 - 2
      const cx = (x0 + x1) / 2
      const cz = (z0 + z1) / 2
      // keep the speedway (and a margin) clear
      if ((cx / (GROUNDS.rx + 30)) ** 2 + (cz / (GROUNDS.rz + 30)) ** 2 < 1) continue
      // the further from the track, the taller the town gets (downtown at the edges)
      const far = Math.min(1, Math.hypot(cx / TOWN.x1, cz / TOWN.z1))
      // split each block into 2x2 lots with a bit of variety
      const lots = rand() < 0.25 ? 1 : 2
      const w = (x1 - x0) / lots
      const d = (z1 - z0) / lots
      for (let i = 0; i < lots; i++)
        for (let j = 0; j < lots; j++) {
          if (rand() < 0.08) continue // a small park / plaza here
          const tower = rand() < 0.12 * far + 0.02
          const floors = tower ? 12 + Math.floor(rand() * 16) : 2 + Math.floor(rand() * (3 + far * 5))
          out.push({
            x: x0 + w * (i + 0.5),
            z: z0 + d * (j + 0.5),
            w: w - 2 - rand() * 3,
            d: d - 2 - rand() * 3,
            h: floors * 3.2,
            style: Math.floor(rand() * 8),
            roof: !tower && floors <= 4 && rand() < 0.45, // small houses get pitched roofs
          })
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
    for (let z = TOWN.z0; z < TOWN.z1; z += 15) {
      for (const side of [-1, 1]) {
        const x = bx + side * (STREET / 2 + 1.2)
        if ((x / (GROUNDS.rx + 20)) ** 2 + (z / (GROUNDS.rz + 20)) ** 2 < 1) continue
        if (rand() < 0.5) trees.push({ x, z, r: rand(), s: rand() })
        else if (rand() < 0.5) lamps.push({ x, z, rot: side > 0 ? -Math.PI / 2 : Math.PI / 2 })
      }
    }
  return { trees, lamps }
}
