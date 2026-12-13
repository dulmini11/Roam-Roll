import * as THREE from 'three'

/*
 * Mini Raceway (x = right, z = toward the camera): a slot-car track on a big table in a dark showroom.
 * The table top is y = 0. One lap: down the right side, through an S-bend, along the near edge, up the inside and over
 * the far flyover, round and back, a loop that dives through an underpass, a full climbing spiral
 * round the giant wheel, over the near flyover and down the left side to the far straight.
 */
export const ROAD_WIDTH = 14
export const LANE = 3.4 // slot distance from the road's centre line
export const FLOOR_Y = -58 // the room's floor, far below the table top
export const ROOM = { w: 760, d: 940, h: 250 }

// chamfered table edge, clockwise from the near left
export const TABLE = [
  [-150, 165], [-108, 212], [108, 212], [150, 165], [150, -165], [108, -212], [-108, -212], [-150, -165],
]

// the giant wheel stands here, with the spiral wound round it
export const WHEEL = { x: 0, z: 40, r: 46 }
const spiral = Array.from({ length: 9 }, (_, k) => {
  const a = (k / 8) * Math.PI * 2
  return [WHEEL.x + WHEEL.r * Math.cos(a), WHEEL.z + WHEEL.r * Math.sin(a), 1 + (k / 8) * 11.5]
})

// x, z, height
const POINTS = [
  [128, -120, 0], [128, -40, 0], [128, 40, 0], [124, 78, 0], [104, 98, 0], [78, 104, 0], [62, 121, 0], [76, 140, 0], // S-bend
  [104, 143, 0], [126, 152, 0], [126, 176, 0], [104, 188, 0], [60, 189, 0], [10, 189, 0], [-40, 188, 0],
  [-76, 174, 0], [-90, 140, 0], [-90, 90, 0], [-90, 30, 0], [-90, -20, 2],
  [-78, -62, 6], [-44, -92, 10], [0, -116, 10.5], [44, -138, 9], [78, -146, 6], // far flyover
  [100, -124, 3], [92, -94, 1], [62, -80, 0], [24, -76, 0], [-20, -72, 0],
  [-52, -84, 0], [-66, -112, 0], [-52, -140, 0], [-22, -150, 0], [4, -136, -1.5], [16, -108, -6], [22, -76, -9], // underpass
  [34, -42, -5.5], [45, -2, -0.5],
  ...spiral,
  [45, 84, 13], [34, 118, 13.5], [4, 140, 13.5], [-40, 146, 13], [-90, 146, 12.5], // near flyover
  [-116, 136, 11], [-129, 108, 8.5], [-130, 60, 4.5], [-130, 10, 1], [-130, -50, 0], [-130, -120, 0],
  [-122, -166, 0], [-90, -188, 0], [-30, -190, 0], [40, -190, 0], [94, -184, 0], [120, -160, 0],
]

// a smooth curve that lies exactly flat on the table wherever it is within 0.4 of it
class Lap extends THREE.CatmullRomCurve3 {
  getPoint(t, target) {
    const p = super.getPoint(t, target)
    p.y = Math.sign(p.y) * Math.max(0, Math.abs(p.y) - 0.4)
    return p
  }
}
export const track = new Lap(POINTS.map(([x, z, y]) => new THREE.Vector3(x, y, z)), true, 'centripetal')
track.arcLengthDivisions = 3000
