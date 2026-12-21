import { useMemo } from 'react'
import * as THREE from 'three'
import { sampleCurve, strip } from '../island/Circuit'
import { track, ROAD_WIDTH, LANE } from './layout'

const N = 2000
const HALF = ROAD_WIDTH / 2
const DECK = 1.3 // thickness of the raised road
export const CUT = HALF + 1.1 // half width of the underpass cut in the table
const CYAN = [0.6, 2.4, 3.2]
export const samples = sampleCurve(track, N, true, { bridges: false })

/** Sample nearest to a table position, among the roads lying on the table */
export function sampleAt(x, z) {
  let best = 0
  let min = Infinity
  samples.pts.forEach((p, i) => {
    const d = (p.x - x) ** 2 + (p.z - z) ** 2 + p.y * p.y * 100
    if (i < N && d < min) (min = d), (best = i)
  })
  return best
}
const at = (i) => samples.pts[((i % N) + N) % N]
/** Is any other piece of road (matching `when`) within `d` of x, z? */
export const roadNear = (x, z, d, when = () => true) => samples.pts.some((p) => (p.x - x) ** 2 + (p.z - z) ** 2 < d * d && when(p))

// flat road that crosses over the underpass is a bridge too
const sunk = (i) => at(i).y < -0.05
const spans = samples.pts.map((p) => p.y === 0 && roadNear(p.x, p.z, CUT + 2, (q) => q.y < -5))
const raised = (i) => at(i).y > 0.25 || spans[i % N]

// [first, last] sample of every stretch where `when` holds
function runs(when) {
  const out = []
  let a = -1
  for (let i = 0; i <= N; i++) {
    const on = i < N && when(i)
    if (on && a < 0) a = i
    if (!on && a >= 0) out.push([a, i]), (a = -1)
  }
  return out.filter(([p, q]) => q - p > 3)
}

/** Points along the lap at a side offset, from sample a to b, following the road's height + y */
export function along(a, b, off, y = 0, step = 2) {
  const out = []
  for (let i = a; i < b + step; i += step) {
    const k = Math.min(i, b)
    const p = at(k)
    const s = samples.sides[k % N]
    out.push(new THREE.Vector3(p.x + s.x * off, p.y + y, p.z + s.y * off))
    if (k === b) break
  }
  return out
}
/** Outline of the underpass cut, for the hole in the table */
export const cuts = runs(sunk).map(([a, b]) => [...along(a, b, CUT, 0, 4), ...along(a, b, -CUT, 0, 4).reverse()])
/** Stretches of road lying on the table */
export const onTable = runs((i) => at(i).y === 0)

// upright band along points, y0 to y1 above them (top: fixed height); uv.x runs along it
function band(points, y0, y1, tile, flip, top) {
  const pos = []
  const uv = []
  let d = 0
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i]
    const b = points[i + 1]
    const e = d + a.distanceTo(b)
    const [u0, u1] = flip ? [-d / tile, -e / tile] : [d / tile, e / tile]
    const A = [a.x, a.y + y0, a.z], B = [a.x, top ?? a.y + y1, a.z], C = [b.x, b.y + y0, b.z], D = [b.x, top ?? b.y + y1, b.z]
    if (flip) {
      pos.push(...A, ...B, ...C, ...B, ...D, ...C)
      uv.push(u0, 0, u0, 1, u1, 0, u0, 1, u1, 1, u1, 0)
    } else {
      pos.push(...A, ...C, ...B, ...B, ...C, ...D)
      uv.push(u0, 0, u1, 0, u0, 1, u0, 1, u1, 0, u1, 1)
    }
    d = e
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.computeVertexNormals()
  return g
}

const tube = (points, r) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points, false, 'centripetal'), points.length * 2, r, 6, false)

const START = sampleAt(128, 20) // sample of the start line, on the right-hand straight
// glowing walls beside the bends: first and last sample, side offset
export const DIVIDERS = [
  [sampleAt(-10, 189), sampleAt(-90, 10), -(HALF + 1.7)],
  [sampleAt(6, -74), sampleAt(-24, -150), -(HALF + 1.7)],
  [sampleAt(98, 100), sampleAt(96, 142), HALF + 1.7],
]

// fine asphalt grain, laid over the whole table by position
function grain() {
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const ctx = c.getContext('2d')
  const img = ctx.createImageData(256, 256)
  for (let i = 0; i < img.data.length; i += 4) {
    const v = 178 + Math.random() * 77
    img.data.set([v, v, v, 255], i)
  }
  ctx.putImageData(img, 0, 0)
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}
function planarUv(g, size) {
  const p = g.attributes.position
  const uv = new Float32Array(p.count * 2)
  for (let i = 0; i < p.count; i++) uv.set([p.getX(i) / size, p.getZ(i) / size], i * 2)
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
  return g
}

function adTexture() {
  const c = document.createElement('canvas')
  c.width = 1024
  c.height = 96
  const ctx = c.getContext('2d')
  const tex = new THREE.CanvasTexture(c)
  const draw = () => {
    ctx.fillStyle = '#f2f5f7'
    ctx.fillRect(0, 0, 1024, 96)
    ctx.fillStyle = '#10141a'
    ctx.fillRect(512, 0, 512, 96)
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.font = '800 46px Unbounded, "Arial Black", sans-serif'
    ctx.fillText('ROAM & ROLL', 256, 50)
    ctx.fillStyle = '#ffffff'
    ctx.fillText('MINI RACEWAY', 768, 50)
    tex.needsUpdate = true
  }
  draw()
  document.fonts?.ready.then(draw)
  tex.wrapS = THREE.RepeatWrapping
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  return tex
}

// columns under the raised road, skipping any that would stand on the road below
function columns() {
  const out = []
  for (const [a, b] of runs((i) => at(i).y > 3.5))
    for (let i = a + 4; i < b; i += 18)
      for (const k of [-1, 1]) {
        const p = at(i)
        const s = samples.sides[i]
        const x = p.x + s.x * (HALF - 0.6) * k
        const z = p.z + s.y * (HALF - 0.6) * k
        if (!roadNear(x, z, HALF + 2.2, (q) => q.y < p.y - 4)) out.push({ x, z, h: p.y - DECK })
      }
  return out
}

/** Slot-car road: black track with slots and kerbs, flyovers on columns with neon rails, an underpass, glowing walls */
export default function MiniTrack() {
  const g = useMemo(() => {
    const s = samples
    const red = new THREE.Color('#d8322c')
    const white = new THREE.Color('#f5f5f5')
    const stripe = (i) => (Math.floor(i / 2) % 2 ? red : white)
    // kerbs sit on the inside of the corners, on the table only
    const kerb = (i, side) => (at(i).y === 0 && !spans[i % N] && Math.abs(s.curv[i % N]) > 0.009 && Math.sign(s.curv[i % N]) === side ? 2 : 0)
    const line = (off, w, lift) => strip(s, { from: () => off - w / 2, to: () => off + w / 2, lift })
    // lane-change slots: cross smoothly from one slot to the other
    const cross = (a, len, dir) => {
      const off = (i) => {
        const t = (i - a) / len
        if (t < 0 || t > 1) return null
        return dir * LANE * (1 - 2 * t * t * (3 - 2 * t))
      }
      return strip(s, { from: (i) => (off(i) === null ? 0 : off(i) - 0.16), to: (i) => (off(i) === null ? 0 : off(i) + 0.16), lift: 0.2 })
    }
    // start/finish chequers
    const chequers = [[], []]
    for (let r = 0; r < 3; r++)
      for (let k = 0; k < 8; k++) {
        chequers[(r + k) % 2].push(
          strip(s, {
            from: () => -HALF + (k * ROAD_WIDTH) / 8,
            to: () => -HALF + ((k + 1) * ROAD_WIDTH) / 8,
            only: (i) => i === START + r,
            lift: 0.18,
          })
        )
      }
    const decks = runs(raised)
    const dips = runs(sunk)
    const sides = [-1, 1]
    const flat = runs((i) => !raised(i) && !sunk(i))
    const ads = along(sampleAt(128, -100), sampleAt(128, 45), -(HALF + 2.2))
    return {
      road: planarUv(strip(s, { from: () => -HALF, to: () => HALF, lift: 0.12 }), 22),
      shoulder: strip(s, { from: () => -CUT, to: () => CUT, lift: 0.07 }),
      rails: sides.flatMap((k) => [line(k * LANE - 0.42, 0.16, 0.17), line(k * LANE + 0.42, 0.16, 0.17)]),
      slots: [line(-LANE, 0.34, 0.18), line(LANE, 0.34, 0.18), ...[sampleAt(60, 189), sampleAt(-90, 100), sampleAt(-130, -60), sampleAt(-20, -190)].flatMap((a) => [cross(a, 34, 1), cross(a, 34, -1)])],
      edges: [line(-HALF + 0.35, 0.2, 0.16), line(HALF - 0.35, 0.2, 0.16)],
      dashes: strip(s, { from: () => -0.14, to: (i) => (i % 5 < 3 ? 0.14 : -0.14), lift: 0.16 }),
      kerbs: [
        strip(s, { from: () => HALF, to: (i) => HALF + kerb(i, 1), lift: 0.2, colorAt: stripe }),
        strip(s, { from: (i) => -HALF - kerb(i, -1), to: () => -HALF, lift: 0.2, colorAt: stripe }),
      ],
      start: chequers,
      // flyovers: slab sides and underside, low clear walls, a neon tube along the top
      deck: decks.flatMap(([a, b]) => [
        ...sides.map((k) => band(along(a, b, k * CUT), -DECK, 0.08, 10)),
        strip(s, { from: (i) => (i >= a && i <= b ? -CUT : 0), to: (i) => (i >= a && i <= b ? CUT : 0), lift: -DECK }),
      ]),
      glass: decks.flatMap(([a, b]) => sides.map((k) => band(along(a, b, k * CUT), 0.08, 1.5, 10))),
      neon: decks.flatMap(([a, b]) => sides.map((k) => tube(along(a, b, k * CUT, 1.6, 4), 0.26))),
      dip: dips.flatMap(([a, b]) => sides.map((k) => band(along(a, b, k * CUT), 0, 0, 10, false, 0.05))),
      dipNeon: dips.flatMap(([a, b]) => sides.map((k) => tube(along(a + 6, b - 6, k * (CUT - 0.25), 1.3, 4), 0.18))),
      // low rail with a thin neon line beside the road lying on the table
      rail: flat.flatMap(([a, b]) => sides.map((k) => band(along(a, b, k * CUT, 0, 2), 0, 0.85, 10))),
      railNeon: flat.flatMap(([a, b]) => sides.map((k) => tube(along(a, b, k * CUT, 0.9, 4), 0.09))),
      columns: columns(),
      dividerWall: DIVIDERS.map(([a, b, off]) => band(along(a, b, off), 0, 1.9, 10)),
      dividerNeon: DIVIDERS.map(([a, b, off]) => tube(along(a, b, off, 2.1, 4), 0.42)),
      gantry: { p: at(START + 1), rot: Math.atan2(s.sides[START].y, -s.sides[START].x) },
      adA: band(ads, 0.1, 3.2, 38),
      adB: band(ads, 0.1, 3.2, 38, true),
    }
  }, [])
  const ad = useMemo(adTexture, [])
  const asphalt = useMemo(grain, [])

  return (
    <group>
      <mesh geometry={g.shoulder} receiveShadow>
        <meshStandardMaterial color="#0c0d10" roughness={0.7} />
      </mesh>
      <mesh geometry={g.road} receiveShadow castShadow>
        <meshStandardMaterial map={asphalt} color="#1d2025" roughness={0.4} metalness={0.15} />
      </mesh>
      {g.rails.map((r, i) => (
        <mesh key={i} geometry={r}>
          <meshStandardMaterial color="#7d8790" roughness={0.3} metalness={0.8} />
        </mesh>
      ))}
      {g.slots.map((r, i) => (
        <mesh key={i} geometry={r}>
          <meshBasicMaterial color="#020203" />
        </mesh>
      ))}
      {[...g.edges, g.dashes].map((r, i) => (
        <mesh key={i} geometry={r}>
          <meshStandardMaterial color="#dfe6ea" emissive="#59666e" />
        </mesh>
      ))}
      {g.kerbs.map((r, i) => (
        <mesh key={i} geometry={r} receiveShadow>
          <meshStandardMaterial vertexColors roughness={0.6} />
        </mesh>
      ))}
      {g.start.map((list, k) =>
        list.map((r, i) => (
          <mesh key={`${k}-${i}`} geometry={r}>
            <meshStandardMaterial color={k ? '#0a0a0c' : '#ffffff'} />
          </mesh>
        ))
      )}
      {g.deck.map((r, i) => (
        <mesh key={i} geometry={r} castShadow>
          <meshStandardMaterial color="#1b1f26" roughness={0.45} side={THREE.DoubleSide} />
        </mesh>
      ))}
      {g.glass.map((r, i) => (
        <mesh key={i} geometry={r}>
          <meshStandardMaterial color="#9fdcf2" transparent opacity={0.22} roughness={0.1} side={THREE.DoubleSide} depthWrite={false} />
        </mesh>
      ))}
      {g.neon.map((n, i) => (
        <mesh key={i} geometry={n}>
          <meshBasicMaterial color={CYAN} toneMapped={false} />
        </mesh>
      ))}
      {g.dip.map((r, i) => (
        <mesh key={i} geometry={r}>
          <meshStandardMaterial color="#1d3a47" roughness={0.6} side={THREE.DoubleSide} />
        </mesh>
      ))}
      {g.dipNeon.map((r, i) => (
        <mesh key={i} geometry={r}>
          <meshBasicMaterial color={CYAN} toneMapped={false} />
        </mesh>
      ))}
      {g.rail.map((r, i) => (
        <mesh key={i} geometry={r}>
          <meshStandardMaterial color="#1b1f26" roughness={0.45} side={THREE.DoubleSide} />
        </mesh>
      ))}
      {g.railNeon.map((r, i) => (
        <mesh key={i} geometry={r}>
          <meshBasicMaterial color={CYAN} toneMapped={false} />
        </mesh>
      ))}
      {g.columns.map((c, i) => (
        <mesh key={i} position={[c.x, c.h / 2, c.z]} castShadow>
          <cylinderGeometry args={[0.65, 0.95, c.h, 12]} />
          <meshStandardMaterial color="#dfe6eb" roughness={0.45} />
        </mesh>
      ))}
      {g.dividerWall.map((r, i) => (
        <mesh key={i} geometry={r}>
          <meshStandardMaterial color="#cfeef8" emissive="#0b9fd0" emissiveIntensity={0.7} side={THREE.DoubleSide} />
        </mesh>
      ))}
      {g.dividerNeon.map((r, i) => (
        <mesh key={i} geometry={r}>
          <meshBasicMaterial color={CYAN} toneMapped={false} />
        </mesh>
      ))}
      {/* start gantry */}
      <group position={g.gantry.p} rotation-y={g.gantry.rot}>
        {[-1, 1].map((k) => (
          <mesh key={k} position={[k * 9.6, 6, 0]} castShadow>
            <boxGeometry args={[0.9, 12, 0.9]} />
            <meshStandardMaterial color="#14171c" roughness={0.4} />
          </mesh>
        ))}
        <mesh position-y={12.4} castShadow>
          <boxGeometry args={[21, 3.6, 1.1]} />
          <meshStandardMaterial color="#14171c" roughness={0.4} />
        </mesh>
        {[-1, 1].map((k) => (
          <mesh key={k} position={[0, 12.4, k * 0.6]} rotation-y={k < 0 ? Math.PI : 0}>
            <planeGeometry args={[19.8, 2.9]} />
            <meshBasicMaterial map={ad} toneMapped={false} />
          </mesh>
        ))}
      </group>
      {[g.adA, g.adB].map((r, i) => (
        <mesh key={i} geometry={r}>
          <meshStandardMaterial map={ad} emissiveMap={ad} emissive="#ffffff" emissiveIntensity={0.25} />
        </mesh>
      ))}
    </group>
  )
}
