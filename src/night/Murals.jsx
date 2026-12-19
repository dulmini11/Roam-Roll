import { useMemo } from 'react'
import * as THREE from 'three'
import { useTexture } from '@react-three/drei'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { Instances } from './Billboards'
import { lots } from './layout'
import { SHOP, SIGN, SIDES, box, emptyOut, roof, shopRow, storeys } from './facades'
import { useNightMaterials } from './RealBuildings'
import { seededRandom } from '../world/track'

/*
 * Tall buildings beside the track with one giant ad covering the front wall (like a building-wrap ad):
 * glowing gold frame round the ad, and the same realistic walls, windows and shops as the other buildings.
 * The front faces local -z, the same way the offices are turned to the street.
 */

const ASPECT = { beauty: 600 / 1100, immersive: 0.62, burger: 0.53, popsicle: 0.46 } // ad width / height
const SHOPS = 6.4 // height of the shop floor under the ad
const WALLS = { beauty: 'marble', immersive: 'sky', burger: 'luxe', popsicle: 'sky' } // building front behind each ad

function buildMural(ad, B) {
  const mw = B - 2
  const mh = mw / ASPECT[ad]
  const H = SHOPS + mh + 2
  const front = -B / 2 - 0.12
  const cy = SHOPS + mh / 2
  const out = emptyOut()
  const rand = seededRandom(ad.length * 17)
  box(out.concrete, 0, 0, B / 2, B / 2, 0, SHOP + SIGN)
  box(out.concrete, 0, 0, B / 2 + 0.3, B / 2 + 0.3, SHOP + SIGN, SHOP + SIGN + 0.3)
  for (const side of SIDES) shopRow(out, 0, 0, B / 2, side, rand)
  const top = storeys(out, WALLS[ad], 0, 0, B / 2, SHOP + SIGN + 0.3, H, rand)
  roof(out, 0, 0, B / 2, Math.max(top, H), rand)
  box(out.concrete, 0, 0, B / 2 - 0.05, B / 2 - 0.05, top - 0.5, Math.max(top, H)) // fills up to the roof
  const body = { walls: out.facades[WALLS[ad]].geometry(), concrete: out.concrete.geometry(), led: out.led.geometry(), shops: out.shops.geometry(), signs: out.signs.geometry() }
  const screen = new THREE.PlaneGeometry(mw, mh).rotateY(Math.PI).translate(0, cy, front)
  const t = 0.35
  const frame = mergeGeometries(
    [
      new THREE.BoxGeometry(mw + 2 * t, t, t).translate(0, cy + mh / 2 + t / 2, front),
      new THREE.BoxGeometry(mw + 2 * t, t, t).translate(0, cy - mh / 2 - t / 2, front),
      new THREE.BoxGeometry(t, mh, t).translate(mw / 2 + t / 2, cy, front),
      new THREE.BoxGeometry(t, mh, t).translate(-mw / 2 - t / 2, cy, front),
    ].map((g) => g.toNonIndexed())
  )
  return { body, screen, frame }
}

function Mural({ ad, items, B, mats }) {
  const map = useTexture(`/models/night/ads/${ad}.jpg`)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 8
  const g = useMemo(() => buildMural(ad, B), [ad, B])
  return (
    <>
      {Object.entries(g.body).map(([part, geometry]) => (
        <Instances key={part} geometry={geometry} items={items} castShadow={part === 'walls'} receiveShadow={part === 'walls'}>
          <primitive object={part === 'walls' ? mats.walls[WALLS[ad]] : mats[part]} attach="material" />
        </Instances>
      ))}
      <Instances geometry={g.screen} items={items}>
        <meshBasicMaterial map={map} color="#dcdcdc" toneMapped={false} />
      </Instances>
      <Instances geometry={g.frame} items={items}>
        <meshBasicMaterial color="#ffd89a" toneMapped={false} />
      </Instances>
    </>
  )
}

export default function Murals() {
  const { groups, B } = useMemo(() => {
    const m = new Map()
    let B = 22
    for (const l of lots()) {
      if (!l.kind.startsWith('mural:')) continue
      const ad = l.kind.slice(6)
      B = l.size * 2 * 0.92
      m.set(ad, [...(m.get(ad) ?? []), { x: l.x, z: l.z, rot: l.face }])
    }
    return { groups: [...m], B }
  }, [])
  const mats = useNightMaterials()
  return groups.map(([ad, items]) => <Mural key={ad} ad={ad} items={items} B={B} mats={mats} />)
}
