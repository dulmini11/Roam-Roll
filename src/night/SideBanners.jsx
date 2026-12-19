import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { useTexture } from '@react-three/drei'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { BLOCK, CITY, lots, track } from './layout'
import { SHOP, SIGN } from './facades'
import { heightFor } from './RealBuildings'

/*
 * Big lit banners on the side walls of some buildings at the crossings, facing the cars that drive
 * towards them. `flat` ones hang on the side wall; `corner` ones wrap round onto the street front.
 */

const ADS = {
  blueberry: { aspect: 768 / 1151 },
  lemon: { aspect: 735 / 919 },
  rouge: { aspect: 0.512, corner: 'rouge', split: true }, // one picture, half on each wall
  watch: { aspect: 1264 / 768, corner: 'ride', cornerAspect: 544 / 760 },
}
const ORDER = ['rouge', 'blueberry', 'watch', 'lemon']
const COUNT = 12
const BOTTOM = SHOP + SIGN + 1.5 // just above the shop signs
const OUT = 0.75 // how far the screen stands off the wall
const RIM = 0.3

/** Buildings whose side wall faces oncoming cars across a side street, spread round the lap */
export function bannerSpots() {
  const N = 600
  const pts = track.getSpacedPoints(N)
  const found = []
  for (const l of lots()) {
    const mural = l.kind.startsWith('mural:')
    if (l.near > 40 || !l.facesTrack || !(mural || l.kind.startsWith('real:'))) continue
    const f = [-Math.round(Math.sin(l.face)), -Math.round(Math.cos(l.face))] // street front
    const cell = (v, v0) => ((v - v0) % BLOCK > BLOCK / 2 ? 1 : -1)
    const side = f[0] ? [0, cell(l.z, CITY.z0)] : [cell(l.x, CITY.x0), 0] // wall on the side street
    let i = 0
    let best = Infinity
    for (let k = 0; k < N; k++) {
      const d = (pts[k].x - l.x - f[0] * 20) ** 2 + (pts[k].z - l.z - f[1] * 20) ** 2
      if (d < best) [best, i] = [d, k]
    }
    const a = pts[(i + N - 2) % N]
    const b = pts[(i + 2) % N]
    const along = ((b.x - a.x) * side[0] + (b.z - a.z) * side[1]) / Math.hypot(b.x - a.x, b.z - a.z)
    if (along > -0.8) continue // seen from behind only
    const half = l.size * 0.92
    const y0 = SHOP + SIGN + 0.3
    const top = mural ? 34 : y0 + Math.max(2, Math.round((heightFor(l) - y0) / 3.6)) * 3.6
    if (top < 22) continue // too low for a big banner
    found.push({ x: l.x, z: l.z, half, top, f, side, i, mural })
  }
  found.sort((a, b) => a.i - b.i)
  const step = Math.max(1, found.length / COUNT)
  const picked = []
  for (let k = 0; k < found.length; k += step) picked.push(found[Math.floor(k)])
  // the big ad buildings already have a front ad, so they only get flat side banners
  let n = 0
  return picked.map((s) => {
    while (s.mural && ADS[ORDER[n % 4]].corner) n++
    return { ...s, ad: ORDER[n++ % 4] }
  })
}

// one screen on the wall with outward normal n, from a to b along the wall (left to right seen from outside)
function panel(screens, rims, back, s, n, a, b, y0, y1, u0 = 0, u1 = 1) {
  const rot = Math.atan2(n[0], n[1])
  const put = (g, along, y, out) =>
    g.rotateY(rot).translate(s.x + n[0] * (s.half + out) + n[1] * along, y, s.z + n[1] * (s.half + out) - n[0] * along)
  const w = b - a
  const h = y1 - y0
  const m = (a + b) / 2
  const cy = (y0 + y1) / 2
  const g = new THREE.PlaneGeometry(w, h)
  const uv = g.attributes.uv
  for (let k = 0; k < 4; k++) uv.setX(k, u0 + uv.getX(k) * (u1 - u0))
  screens.push(put(g, m, cy, OUT))
  back.push(put(new THREE.BoxGeometry(w - 0.3, h, OUT - 0.05), m, cy, (OUT - 0.05) / 2))
  for (const y of [y0 - RIM / 2, y1 + RIM / 2]) rims.push(put(new THREE.BoxGeometry(w + RIM * 2, RIM, OUT + 0.1), m, y, (OUT + 0.1) / 2))
  return (along) => rims.push(put(new THREE.BoxGeometry(RIM, h, OUT + 0.1), along, cy, (OUT + 0.1) / 2)) // upright edge
}

function build() {
  const screens = Object.fromEntries(['blueberry', 'lemon', 'rouge', 'watch', 'ride'].map((k) => [k, []]))
  const rims = []
  const back = []
  for (const s of bannerSpots()) {
    const ad = ADS[s.ad]
    const room = s.top - 1 - BOTTOM
    if (!ad.corner) {
      const h = Math.min(room, (s.half * 2 - 2.4) / ad.aspect)
      const w = h * ad.aspect
      const y0 = BOTTOM + (room - h) / 2
      const edge = panel(screens[s.ad], rims, back, s, s.side, -w / 2, w / 2, y0, y0 + h)
      edge(-w / 2 - RIM / 2)
      edge(w / 2 + RIM / 2)
      continue
    }
    const h = Math.min(room, 22, (s.half * 2 - 1) / ad.aspect)
    const y0 = BOTTOM + (room - h) / 2
    const c = s.half + OUT // the screens meet at the corner
    // is the side wall left of the corner, seen from the crossing?
    const left = s.side[1] * s.f[0] - s.side[0] * s.f[1] > 0
    const wall = (name, n, isLeft, w, u0, u1) => {
      const edge = isLeft ? panel(screens[name], rims, back, s, n, c - w, c, y0, y0 + h, u0, u1) : panel(screens[name], rims, back, s, n, -c, w - c, y0, y0 + h, u0, u1)
      edge(isLeft ? c - w - RIM / 2 : w - c + RIM / 2)
    }
    const w = h * ad.aspect
    if (ad.split) {
      wall(s.ad, s.side, left, w, left ? 0 : 0.5, left ? 0.5 : 1)
      wall(s.ad, s.f, !left, w, left ? 0.5 : 0, left ? 1 : 0.5)
    } else {
      wall(s.ad, s.side, left, w, 0, 1)
      wall(ad.corner, s.f, !left, h * ad.cornerAspect, 0, 1)
    }
  }
  const merge = (list) => (list.length ? mergeGeometries(list) : null)
  return { screens: Object.entries(screens).map(([k, v]) => [k, merge(v)]).filter(([, g]) => g), rims: merge(rims), back: merge(back) }
}

function Screen({ ad, geometry }) {
  const map = useTexture(`/models/night/ads/${ad}.jpg`)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 8
  return (
    <mesh geometry={geometry}>
      <meshBasicMaterial map={map} color="#d2d2d2" toneMapped={false} />
    </mesh>
  )
}

export default function SideBanners() {
  const g = useMemo(build, [])
  useEffect(() => () => [...g.screens.map(([, s]) => s), g.rims, g.back].forEach((s) => s.dispose()), [g])
  return (
    <>
      {g.screens.map(([ad, geometry]) => (
        <Screen key={ad} ad={ad} geometry={geometry} />
      ))}
      <mesh geometry={g.back}>
        <meshStandardMaterial color="#101116" roughness={0.6} />
      </mesh>
      <mesh geometry={g.rims}>
        <meshBasicMaterial color="#ffd89a" toneMapped={false} />
      </mesh>
    </>
  )
}
