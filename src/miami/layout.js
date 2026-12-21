import * as THREE from 'three'
import lap from './lap.json'

/*
 * Location 06 (x = east, z = south, metres). The road, buildings and sea all come from
 * public/models/miami/city.glb; lap.json is the racing line round it, traced along the road's centre.
 *   start (north-east) → south down the avenue → over the bridge → the southern loop
 *   → back north over the second bridge → round the top → start. About 6.2 km.
 */
export const ROAD_WIDTH = 26

export const track = new THREE.CatmullRomCurve3(
  lap.map(([x, y, z]) => new THREE.Vector3(x, y, z)),
  true,
  'centripetal'
)

// metres along the lap where the city model has fences and roadworks right across the road
export const CLEARED = [
  [5630, 5710],
  [5840, 5950],
]
