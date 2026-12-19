import * as THREE from 'three'
import { seededRandom } from '../world/track'

/*
 * Smart, upmarket night buildings. The four luxury fronts (luxe, marble, sky, terrace), window lights and
 * signs are drawn for this game; the office fronts and shop windows come from
 * "burnout revenge - central route long" by amogusstrikesback2 on Sketchfab, CC BY 4.0
 * https://sketchfab.com/3d-models/burnout-revenge-central-route-long-96d5596ba7744ddcbe7b5547903c606e
 * Changed for this game: sharpened, with new window lights and complete building shapes.
 *
 * Every front has two pictures: the wall itself, and its lit windows (a bigger picture covering
 * `tiles` × `tiles` copies of the wall, so neighbouring windows are lit differently).
 */
// w, h: metres one wall picture covers. floors: storeys in it. u: the part of its width to use.
export const FACADES = {
  luxe: { w: 12, h: 14.4, floors: 4, tiles: 3 }, // dark glass, bronze fins
  marble: { w: 12, h: 14.4, floors: 4, tiles: 3 }, // cream stone, tall windows
  sky: { w: 12, h: 14.4, floors: 4, tiles: 3 }, // blue glass, champagne lines
  terrace: { w: 14, h: 14.4, floors: 4, tiles: 3, ledge: true }, // white apartments, glass balconies
  glassA: { w: 19, h: 14, floors: 4, tiles: 2 },
  glassB: { w: 21, h: 27, floors: 8, tiles: 2, u: [0.235, 0.945] },
  bands: { w: 21, h: 27, floors: 8, tiles: 2 },
  piers: { w: 21, h: 18, floors: 5, tiles: 2 },
  glassC: { w: 21, h: 24, floors: 7, tiles: 2, u: [0.02, 0.5] },
}
const NEAR = ['luxe', 'marble', 'terrace', 'sky', 'marble', 'luxe', 'terrace']
const FAR = ['sky', 'luxe', 'glassA', 'glassB', 'marble', 'bands', 'terrace', 'piers', 'glassC', 'sky']

/** Which front a lot gets: only the luxury ones beside the track, mixed with office towers further out */
export function facadeFor(near, r) {
  const list = near < 60 ? NEAR : FAR
  return list[Math.floor(((r * 53) % 1) * list.length)]
}

export const SHOP = 4.6 // height of the shop windows
export const SIGN = 1.1 // height of the lit sign above them

// collects flat quads for one material
class Quads {
  constructor() {
    this.p = []
    this.n = []
    this.t = []
    this.i = []
  }
  // corners: bottom left, bottom right, top right, top left (seen from outside)
  add(a, b, c, d, n, [u0, v0, u1, v1]) {
    const k = this.p.length / 3
    this.p.push(...a, ...b, ...c, ...d)
    for (let q = 0; q < 4; q++) this.n.push(...n)
    this.t.push(u0, v0, u1, v0, u1, v1, u0, v1)
    this.i.push(k, k + 1, k + 2, k, k + 2, k + 3)
  }
  geometry() {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3))
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3))
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.t, 2))
    g.setIndex(this.i)
    return g
  }
}

// the four walls of a box: outward normal, and the wall's direction seen from outside
export const SIDES = [
  { n: [0, 0, 1], d: [1, 0] },
  { n: [1, 0, 0], d: [0, -1] },
  { n: [0, 0, -1], d: [-1, 0] },
  { n: [-1, 0, 0], d: [0, 1] },
]

// a thin line of warm light all round a building
function lightRing(out, x, z, half, y, h) {
  for (const side of SIDES) wall(out.led, x, z, half, side, -half, half, y, y + h, [0, 0, 1, 1])
}

function wall(q, x, z, half, side, a, b, y0, y1, uv, out = 0) {
  const { n, d } = side
  const at = (s, y) => [x + n[0] * (half + out) + d[0] * s, y, z + n[2] * (half + out) + d[1] * s]
  q.add(at(a, y0), at(b, y0), at(b, y1), at(a, y1), n, uv)
}

// plain concrete box (4 m per picture)
export function box(q, x, z, hx, hz, y0, y1) {
  for (const { n, d } of SIDES) {
    const off = n[0] ? hx : hz
    const len = n[0] ? hz : hx
    const at = (s, y) => [x + n[0] * off + d[0] * s, y, z + n[2] * off + d[1] * s]
    q.add(at(-len, y0), at(len, y0), at(len, y1), at(-len, y1), n, [0, y0 / 4, len / 2, y1 / 4])
  }
  q.add([x - hx, y1, z + hz], [x + hx, y1, z + hz], [x + hx, y1, z - hz], [x - hx, y1, z - hz], [0, 1, 0], [0, 0, hx / 2, hz / 2])
}

// one block of storeys: snapped to whole floors, every wall section lit in its own way
export function storeys(out, name, x, z, half, y0, h, rand) {
  const f = FACADES[name]
  const floor = f.h / f.floors
  const n = Math.max(2, Math.round((h - y0) / floor))
  const top = y0 + n * floor
  const [ua, ub] = f.u ?? [0, 1]
  for (const side of SIDES) {
    const count = Math.max(1, Math.round((half * 2) / (f.w * (ub - ua))))
    for (let k = 0; k < count; k++) {
      const a = -half + (k / count) * half * 2
      const b = -half + ((k + 1) / count) * half * 2
      const iu = Math.floor(rand() * f.tiles)
      const iv = Math.floor(rand() * f.tiles)
      wall(out.facades[name], x, z, half, side, a, b, y0, top, [iu + ua, iv, iu + ub, iv + n / f.floors])
    }
  }
  // real balcony slabs
  if (f.ledge) for (let k = 1; k < n; k++) box(out.trim, x, z, half + 0.4, half + 0.4, y0 + k * floor - 0.32, y0 + k * floor)
  return top
}

export function roof(out, x, z, half, y, rand) {
  // parapet, then the usual rooftop clutter
  const t = 0.35
  for (const s of [-1, 1]) {
    box(out.concrete, x, z + s * (half - t / 2 + 0.12), half + 0.12, t / 2, y - 0.3, y + 1.1)
    box(out.concrete, x + s * (half - t / 2 + 0.12), z, t / 2, half + 0.12, y - 0.3, y + 1.1)
  }
  box(out.concrete, x, z, half, half, y - 0.4, y)
  lightRing(out, x, z, half + 0.24, y + 0.55, 0.16)
  const px = (rand() - 0.5) * half
  const pz = (rand() - 0.5) * half
  box(out.concrete, x + px, z + pz, 2.6, 2, y, y + 3) // stair house
  box(out.concrete, x + px, z + pz, 1.4, 1.4, y + 3, y + 5) // water tank
  for (let k = 0; k < 3; k++) box(out.concrete, x - px * 1.2 + k * 2.1 - 2, z - pz * 1.2, 0.8, 0.6, y, y + 1.2) // cooling units
}

/** Shop windows and a lit sign along one wall */
export function shopRow(out, x, z, half, side, rand) {
  const n = Math.round((half * 2) / 4.8)
  const w = (half * 2 - 0.8) / n
  for (let k = 0; k < n; k++) {
    const a = -half + 0.4 + k * w
    const c = Math.floor(rand() * 16)
    const u = (c % 4) / 4
    const v = 1 - Math.floor(c / 4) / 4
    wall(out.shops, x, z, half, side, a + 0.12, a + w - 0.12, 0.15, SHOP, [u + 0.004, v - 0.246, u + 0.246, v - 0.004], 0.06)
  }
  // one or two signs per front, not wall to wall
  const signs = 1 + Math.floor(rand() * 2)
  for (let k = 0; k < signs; k++) {
    const mid = -half + ((k + 0.5) / signs) * half * 2 + (rand() - 0.5) * 1.5
    const s = Math.floor(rand() * 16)
    const u = (s % 2) / 2
    const v = 1 - Math.floor(s / 2) / 8
    wall(out.signs, x, z, half, side, mid - 3.9, mid + 3.9, SHOP + 0.12, SHOP + 0.12 + SIGN - 0.12, [u + 0.002, v - 0.123, u + 0.498, v - 0.002], 0.34)
  }
}

export const emptyOut = () => ({
  facades: Object.fromEntries(Object.keys(FACADES).map((k) => [k, new Quads()])),
  concrete: new Quads(),
  trim: new Quads(),
  led: new Quads(),
  shops: new Quads(),
  signs: new Quads(),
  beacons: new Quads(),
})

/** Builds every lot of kind `real:<front>` into one mesh per material */
export function buildCity(lots, heightFor) {
  const out = emptyOut()
  lots.forEach((l, i) => {
    if (!l.kind.startsWith('real:')) return
    const name = l.kind.slice(5)
    const rand = seededRandom(i * 7 + 11)
    const half = l.size * 0.92
    const h = heightFor(l)
    const { x, z } = l
    // street floor: piers, shops and a ledge with signs
    box(out.concrete, x, z, half, half, 0, SHOP + SIGN)
    box(out.concrete, x, z, half + 0.3, half + 0.3, SHOP + SIGN, SHOP + SIGN + 0.3)
    if (l.near < 130) for (const side of SIDES) shopRow(out, x, z, half, side, rand)
    lightRing(out, x, z, half + 0.32, SHOP + SIGN + 0.08, 0.14)
    let y = SHOP + SIGN + 0.3
    let r = half
    if (h > 48 && rand() < 0.65) {
      // tall ones step back part way up
      y = storeys(out, name, x, z, r, y, y + (h - y) * (0.35 + rand() * 0.3), rand)
      box(out.concrete, x, z, r + 0.2, r + 0.2, y - 0.1, y + 0.7)
      r *= 0.72 + rand() * 0.12
    }
    const y0 = y
    y = storeys(out, name, x, z, r, y, h, rand)
    // some have lines of light up their corners
    if (name !== 'marble' && name !== 'terrace' && rand() < 0.4)
      for (const side of SIDES) wall(out.led, x, z, r, side, -r, -r + 0.22, y0, y, [0, 0, 1, 1], 0.05)
    roof(out, x, z, r, y, rand)
    if (h > 78) {
      box(out.concrete, x, z, 0.12, 0.12, y, y + 9)
      box(out.beacons, x, z, 0.35, 0.35, y + 9, y + 9.7)
    }
  })
  return out
}

/**
 * Night wall material: lit windows, plus the light a real street throws up the first storeys
 * and a faint blue glow from the sky, so unlit walls never turn into black boxes.
 */
export function nightWall(params, { street = 0.5, sky = 0.07, reach = 11 } = {}) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.85, ...params })
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vHeight;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvHeight = ( modelMatrix * vec4( position, 1.0 ) ).y;')
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vHeight;')
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        totalEmissiveRadiance += diffuseColor.rgb * ( vec3( 1.0, 0.68, 0.4 ) * ${street.toFixed(3)} * exp( - vHeight / ${reach.toFixed(1)} ) + vec3( 0.55, 0.7, 1.0 ) * ${sky.toFixed(3)} );`
      )
  }
  m.customProgramCacheKey = () => `nightWall${street}-${sky}-${reach}`
  return m
}
