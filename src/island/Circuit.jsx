import { useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { circuit, SERVICE_ROADS, ROAD_WIDTH, PIT, CROSSINGS, BRIDGE_RADIUS, SKIRT_SLOPE, isFree } from './layout'

const N = 1000
const DECK = 1.3 // bridge deck thickness

// Sample the curve once: points, flat side vectors, signed curvature, bridge flags
export function sampleCurve(curve, n, closed, { bridges = true } = {}) {
  const pts = []
  const sides = []
  const flat = []
  for (let i = 0; i <= n; i++) {
    const u = closed ? (i % n) / n : i / n
    const p = curve.getPointAt(u)
    const t = curve.getTangentAt(u)
    pts.push(p)
    const len = Math.hypot(t.x, t.z) || 1
    flat.push(new THREE.Vector2(t.x / len, t.z / len))
    sides.push(new THREE.Vector2(-t.z / len, t.x / len)) // left side, level with the ground
  }
  // curvature (+ = bending toward the left side)
  const raw = flat.map((t, i) => {
    const t2 = flat[Math.min(i + 1, n)]
    return -(t.y * t2.x - t.x * t2.y)
  })
  const W = 8
  const curv = raw.map((_, i) => {
    let sum = 0
    for (let k = -W; k <= W; k++) sum += raw[closed ? (i + k + n) % n : Math.max(0, Math.min(n, i + k))]
    return sum / (2 * W + 1)
  })
  // upper-level road near any crossing is a bridge (no embankment, so the lower road stays open)
  const bridge = bridges
    ? pts.map((p) => CROSSINGS.some((c) => Math.hypot(p.x - c.x, p.z - c.z) < BRIDGE_RADIUS && p.y > c.low + 2))
    : pts.map(() => false)
  return { pts, sides, curv, bridge, n }
}

/**
 * Strip along the samples between two side offsets (to > from).
 * yFrom / yTo give the height of each edge (defaults: road height + lift).
 * only(i) = false leaves that piece out.
 */
export function strip(s, { from, to, lift = 0, yFrom, yTo, colorAt, only }) {
  const pos = []
  const col = []
  const edge = (i, off, y) => {
    const p = s.pts[i]
    const sd = s.sides[i]
    return [p.x + sd.x * off, y ?? p.y + lift, p.z + sd.y * off]
  }
  for (let i = 0; i < s.n; i++) {
    if (only && !only(i)) continue
    const a0 = from(i), a1 = to(i), b0 = from(i + 1), b1 = to(i + 1)
    if (a1 - a0 < 0.01 && b1 - b0 < 0.01) continue
    const a = edge(i, a0, yFrom?.(i))
    const b = edge(i, a1, yTo?.(i))
    const c = edge(i + 1, b0, yFrom?.(i + 1))
    const d = edge(i + 1, b1, yTo?.(i + 1))
    pos.push(...a, ...b, ...c, ...b, ...d, ...c)
    if (colorAt) {
      const k = colorAt(i)
      for (let v = 0; v < 6; v++) col.push(k.r, k.g, k.b)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  if (colorAt) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  g.computeVertexNormals()
  return g
}

// vertical wall along one side offset, from bottom(i) to top(i) height; only where `when(i)`
function wall(s, off, bottom, top, when) {
  const pos = []
  for (let i = 0; i < s.n; i++) {
    if (!when(i) || !when(i + 1)) continue
    const P = (j, y) => [s.pts[j].x + s.sides[j].x * off, y, s.pts[j].z + s.sides[j].y * off]
    const a = P(i, bottom(i)), b = P(i, top(i)), c = P(i + 1, bottom(i + 1)), d = P(i + 1, top(i + 1))
    pos.push(...a, ...b, ...c, ...b, ...d, ...c)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.computeVertexNormals()
  return g
}

// wall like above, but its side offset can change along the track (follows verges and run-offs)
export function wallVar(s, offAt, bottom, top, when) {
  const pos = []
  for (let i = 0; i < s.n; i++) {
    if (!when(i) || !when(i + 1)) continue
    const P = (j, y) => {
      const off = offAt(j)
      return [s.pts[j].x + s.sides[j].x * off, y, s.pts[j].z + s.sides[j].y * off]
    }
    const a = P(i, bottom(i)), b = P(i, top(i)), c = P(i + 1, bottom(i + 1)), d = P(i + 1, top(i + 1))
    pos.push(...a, ...b, ...c, ...b, ...d, ...c)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.computeVertexNormals()
  return g
}

/** What lies beside the circuit at each sample: grass verge, sand run-off, and where the pit lane opens */
export function roadside(s) {
  const half = ROAD_WIDTH / 2
  const onBridge = (i) => s.bridge[i % s.n]
  const raised = (i) => s.pts[i % s.n].y > 0.5
  // grass verge (narrow on the bridge, where the walls are)
  const verge = (i) => (onBridge(i) ? half + 1 : half + 3.5)
  // sand run-off on the outside of corners at ground level
  const runoff = (i, side) => {
    if (raised(i)) return 0
    const c = s.curv[i % s.n]
    const outside = c > 0 ? -1 : 1
    if (outside !== side) return 0
    return Math.min(16, Math.max(0, (Math.abs(c) - 0.012) * 420))
  }
  // no barrier on the pit-lane side of the main straight (cars enter the pits there)
  const pitSide = (i, side) => {
    const p = s.pts[i % s.n]
    const x = p.x + s.sides[i % s.n].x * side * 10
    const z = p.z + s.sides[i % s.n].y * side * 10
    return x > PIT.x0 - 10 && x < PIT.x1 + 10 && z < PIT.z1 + 4 && z > PIT.z0 - 6
  }
  return { onBridge, raised, verge, runoff, pitSide }
}

export default function Circuit() {
  const parts = useMemo(() => {
    const s = sampleCurve(circuit, N, true)
    const half = ROAD_WIDTH / 2
    const { onBridge, raised, verge, runoff, pitSide } = roadside(s)
    const kerb = (i) => (Math.abs(s.curv[i % N]) > 0.018 && !onBridge(i) ? 1.5 : 0)
    // embankment under raised road (not on the bridge — cars drive underneath there)
    const skirt = (i) => (onBridge(i) ? 0 : Math.max(0, s.pts[i % N].y - 0.05) * SKIRT_SLOPE)
    const ground = () => 0.02
    const top = (i) => s.pts[i % N].y + 0.03

    const red = new THREE.Color('#e2453f')
    const white = new THREE.Color('#ffffff')
    const stripe = (i) => (Math.floor(i / 2) % 2 ? red : white)

    // start line on the main straight
    let startI = 0
    let best = Infinity
    s.pts.forEach((p, i) => {
      const d = (p.x - 60) ** 2 + (p.z + 64) ** 2
      if (d < best) (best = d), (startI = i)
    })
    const sp = s.pts[startI]
    const sf = s.sides[startI]

    // bridge pillars: pairs under the deck, skipping any that would stand on the lower road
    const pillars = []
    for (let i = 0; i < N; i += 7) {
      if (!onBridge(i)) continue
      const p = s.pts[i]
      for (const side of [-1, 1]) {
        const x = p.x + s.sides[i].x * (half - 0.5) * side
        const z = p.z + s.sides[i].y * (half - 0.5) * side
        const blocked = s.pts.some((q) => q.y < 1.5 && Math.hypot(q.x - x, q.z - z) < half + 2.5)
        if (!blocked) pillars.push({ x, z, h: p.y - DECK })
      }
    }

    // --- trackside: barriers, tyre walls, floodlight pillars (both sides) ---
    const barrierOff = (i, side) => side * (verge(i) + runoff(i, side) + 0.6)
    const barrierWhen = (side) => (i) => !onBridge(i) && !pitSide(i, side)
    const bBottom = (i) => s.pts[i % N].y - 0.4
    const bTop = (i) => s.pts[i % N].y + 0.85
    const bStripeLow = (i) => s.pts[i % N].y + 0.62
    const bStripeTop = (i) => s.pts[i % N].y + 0.86

    // tyre stacks just in front of the barrier on the outside of corners (3 high, red/white tops)
    const tyres = []
    for (let i = 0; i < N; i++) {
      if (onBridge(i) || raised(i)) continue
      for (const side of [-1, 1]) {
        if (runoff(i, side) < 2 || pitSide(i, side)) continue
        const off = side * (verge(i) + runoff(i, side) + 0.25)
        const p = s.pts[i]
        const sd = s.sides[i]
        const tx = sd.y, tz = -sd.x // along the track
        for (const along of [-0.42, 0.42]) {
          const x = p.x + sd.x * off + tx * along
          const z = p.z + sd.y * off + tz * along
          for (let h = 0; h < 3; h++) tyres.push({ x, z, y: p.y + 0.12 + h * 0.24, top: h === 2, stripe: Math.floor(i / 2) % 2 })
        }
      }
    }

    // floodlight pillars every ~40 m, alternating sides, behind the barrier, facing the track
    const lights = []
    for (let i = 0, k = 0; i < N; i += 24, k++) {
      if (onBridge(i) || raised(i)) continue
      const side = k % 2 ? 1 : -1
      if (pitSide(i, side)) continue
      const off = side * (verge(i) + runoff(i, side) + 3.5)
      const p = s.pts[i]
      const x = p.x + s.sides[i].x * off
      const z = p.z + s.sides[i].y * off
      if (!isFree(x, z, { road: 8, pad: 2, coast: 8 })) continue
      lights.push({ x, z, rot: Math.atan2(-s.sides[i].x * side, -s.sides[i].y * side) })
    }

    const services = SERVICE_ROADS.map((r) => {
      const svc = sampleCurve(r, Math.max(8, Math.ceil(r.getLength() / 3)), false)
      svc.bridge = svc.bridge.map(() => false)
      return strip(svc, { from: () => -2.6, to: () => 2.6, lift: 0.06 })
    })

    return {
      skirtL: strip(s, { from: verge, to: (i) => verge(i) + skirt(i), yFrom: top, yTo: ground }),
      skirtR: strip(s, { from: (i) => -verge(i) - skirt(i), to: (i) => -verge(i), yFrom: ground, yTo: top }),
      verge: strip(s, { from: (i) => -verge(i), to: verge, lift: 0.04 }),
      runL: strip(s, { from: verge, to: (i) => verge(i) + runoff(i, 1), lift: 0.05 }),
      runR: strip(s, { from: (i) => -verge(i) - runoff(i, -1), to: (i) => -verge(i), lift: 0.05 }),
      asphalt: strip(s, { from: () => -half, to: () => half, lift: 0.08 }),
      lineL: strip(s, { from: () => half - 0.7, to: () => half - 0.35, lift: 0.1 }),
      lineR: strip(s, { from: () => -half + 0.35, to: () => -half + 0.7, lift: 0.1 }),
      kerbL: strip(s, { from: () => half, to: (i) => half + kerb(i), lift: 0.09, colorAt: stripe }),
      kerbR: strip(s, { from: (i) => -half - kerb(i), to: () => -half, lift: 0.09, colorAt: stripe }),
      // bridge: side walls above the deck, deck sides and underside
      wallL: wall(s, half + 1, (i) => s.pts[i].y, (i) => s.pts[i].y + 1.2, onBridge),
      wallR: wall(s, -half - 1, (i) => s.pts[i].y, (i) => s.pts[i].y + 1.2, onBridge),
      deckL: wall(s, half + 1, (i) => s.pts[i].y - DECK, (i) => s.pts[i].y, onBridge),
      deckR: wall(s, -half - 1, (i) => s.pts[i].y - DECK, (i) => s.pts[i].y, onBridge),
      deckBottom: strip(s, {
        from: (i) => (onBridge(i) ? -half - 1 : 0),
        to: (i) => (onBridge(i) ? half + 1 : 0),
        lift: -DECK,
      }),
      pillars,
      services,
      barrierL: wallVar(s, (i) => barrierOff(i, 1), bBottom, bTop, barrierWhen(1)),
      barrierR: wallVar(s, (i) => barrierOff(i, -1), bBottom, bTop, barrierWhen(-1)),
      stripeL: wallVar(s, (i) => barrierOff(i, 1) - 0.02, bStripeLow, bStripeTop, barrierWhen(1)),
      stripeR: wallVar(s, (i) => barrierOff(i, -1) + 0.02, bStripeLow, bStripeTop, barrierWhen(-1)),
      tyres,
      lights,
      // flat tangent is (side.y, -side.x); the line's width runs across the road
      start: { x: sp.x, y: sp.y, z: sp.z, angle: Math.atan2(sf.y, -sf.x) },
    }
  }, [])

  const checker = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 208
    c.height = 32
    const ctx = c.getContext('2d')
    for (let x = 0; x < 13; x++)
      for (let y = 0; y < 2; y++) {
        ctx.fillStyle = (x + y) % 2 ? '#222' : '#fff'
        ctx.fillRect(x * 16, y * 16, 16, 16)
      }
    const t = new THREE.CanvasTexture(c)
    t.magFilter = THREE.NearestFilter
    t.colorSpace = THREE.SRGBColorSpace
    return t
  }, [])

  const pillarRef = useRef()
  useLayoutEffect(() => {
    const d = new THREE.Object3D()
    parts.pillars.forEach((p, i) => {
      d.position.set(p.x, p.h / 2, p.z)
      d.scale.set(1, p.h, 1)
      d.updateMatrix()
      pillarRef.current.setMatrixAt(i, d.matrix)
    })
    pillarRef.current.instanceMatrix.needsUpdate = true
    pillarRef.current.computeBoundingSphere()
  }, [parts])

  const concrete = '#d9d5ce'
  return (
    <group>
      <mesh geometry={parts.skirtL} receiveShadow>
        <meshStandardMaterial color="#6ea944" roughness={1} side={THREE.DoubleSide} />
      </mesh>
      <mesh geometry={parts.skirtR} receiveShadow>
        <meshStandardMaterial color="#6ea944" roughness={1} side={THREE.DoubleSide} />
      </mesh>
      <mesh geometry={parts.verge} receiveShadow>
        <meshStandardMaterial color="#4fae84" roughness={1} />
      </mesh>
      <mesh geometry={parts.runL} receiveShadow>
        <meshStandardMaterial color="#ecd9a8" roughness={1} />
      </mesh>
      <mesh geometry={parts.runR} receiveShadow>
        <meshStandardMaterial color="#ecd9a8" roughness={1} />
      </mesh>
      <mesh geometry={parts.asphalt} receiveShadow castShadow>
        <meshStandardMaterial color="#45424d" roughness={0.9} />
      </mesh>
      <mesh geometry={parts.lineL}>
        <meshStandardMaterial color="#f4f4f4" />
      </mesh>
      <mesh geometry={parts.lineR}>
        <meshStandardMaterial color="#f4f4f4" />
      </mesh>
      <mesh geometry={parts.kerbL}>
        <meshStandardMaterial vertexColors roughness={0.8} />
      </mesh>
      <mesh geometry={parts.kerbR}>
        <meshStandardMaterial vertexColors roughness={0.8} />
      </mesh>

      {/* bridge */}
      {['wallL', 'wallR'].map((k) => (
        <mesh key={k} geometry={parts[k]} castShadow>
          <meshStandardMaterial color="#f4f2ee" side={THREE.DoubleSide} />
        </mesh>
      ))}
      {['deckL', 'deckR', 'deckBottom'].map((k) => (
        <mesh key={k} geometry={parts[k]} castShadow receiveShadow>
          <meshStandardMaterial color={concrete} side={THREE.DoubleSide} />
        </mesh>
      ))}
      {/* barriers along both sides, with a red stripe on top */}
      {['barrierL', 'barrierR'].map((k) => (
        <mesh key={k} geometry={parts[k]} castShadow receiveShadow>
          <meshStandardMaterial color="#c3c6cc" metalness={0.3} roughness={0.5} side={THREE.DoubleSide} />
        </mesh>
      ))}
      {['stripeL', 'stripeR'].map((k) => (
        <mesh key={k} geometry={parts[k]}>
          <meshStandardMaterial color="#e2453f" side={THREE.DoubleSide} />
        </mesh>
      ))}
      <Tyres items={parts.tyres} />
      <Floodlights items={parts.lights} />

      <instancedMesh ref={pillarRef} args={[undefined, undefined, parts.pillars.length]} castShadow>
        <boxGeometry args={[1.6, 1, 1.6]} />
        <meshStandardMaterial color={concrete} />
      </instancedMesh>

      {parts.services.map((g, i) => (
        <mesh key={i} geometry={g} receiveShadow>
          <meshStandardMaterial color="#5c5866" roughness={0.95} />
        </mesh>
      ))}

      {/* pit lane alongside the main straight */}
      <mesh rotation-x={-Math.PI / 2} position={[(PIT.x0 + PIT.x1) / 2, 0.07, PIT.z1 + 2.8]} receiveShadow>
        <planeGeometry args={[PIT.x1 - PIT.x0, 5]} />
        <meshStandardMaterial color="#55525d" roughness={0.9} />
      </mesh>

      <mesh position={[parts.start.x, parts.start.y + 0.12, parts.start.z]} rotation={[-Math.PI / 2, 0, parts.start.angle]}>
        <planeGeometry args={[ROAD_WIDTH, 2]} />
        <meshStandardMaterial map={checker} />
      </mesh>
    </group>
  )
}

// stacked tyres: black, with red and white tyres on top
export function Tyres({ items }) {
  const ref = useRef()
  useLayoutEffect(() => {
    const d = new THREE.Object3D()
    const c = new THREE.Color()
    items.forEach((t, i) => {
      d.position.set(t.x, t.y, t.z)
      d.updateMatrix()
      ref.current.setMatrixAt(i, d.matrix)
      ref.current.setColorAt(i, t.top ? c.set(t.stripe ? '#e2453f' : '#f4f4f4') : c.set('#1f1f22'))
    })
    ref.current.instanceMatrix.needsUpdate = true
    ref.current.instanceColor.needsUpdate = true
    ref.current.computeBoundingSphere()
  }, [items])
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, items.length]} castShadow receiveShadow>
      <cylinderGeometry args={[0.32, 0.32, 0.23, 10]} />
      <meshStandardMaterial roughness={0.9} />
    </instancedMesh>
  )
}

// tall floodlight pillars: pole, cross-arm and a bright lamp panel facing the track
export function Floodlights({ items }) {
  const pole = useRef()
  const head = useRef()
  const lamp = useRef()
  useLayoutEffect(() => {
    const d = new THREE.Object3D()
    items.forEach((l, i) => {
      d.position.set(l.x, 0, l.z)
      d.rotation.set(0, l.rot, 0)
      d.updateMatrix()
      for (const r of [pole, head, lamp]) r.current.setMatrixAt(i, d.matrix)
    })
    for (const r of [pole, head, lamp]) {
      r.current.instanceMatrix.needsUpdate = true
      r.current.computeBoundingSphere()
    }
  }, [items])
  const poleGeo = useMemo(() => new THREE.CylinderGeometry(0.18, 0.3, 15, 8).translate(0, 7.5, 0), [])
  const headGeo = useMemo(() => new THREE.BoxGeometry(3.2, 1.4, 0.5).translate(0, 15.3, 0.3), [])
  const lampGeo = useMemo(() => new THREE.PlaneGeometry(2.9, 1.1).translate(0, 15.3, 0.56), [])
  return (
    <>
      <instancedMesh ref={pole} args={[poleGeo, undefined, items.length]} castShadow>
        <meshStandardMaterial color="#9aa0a8" metalness={0.4} roughness={0.5} />
      </instancedMesh>
      <instancedMesh ref={head} args={[headGeo, undefined, items.length]} castShadow>
        <meshStandardMaterial color="#3a3d44" />
      </instancedMesh>
      <instancedMesh ref={lamp} args={[lampGeo, undefined, items.length]}>
        <meshStandardMaterial color="#fffbe6" emissive="#fff3c4" emissiveIntensity={1.6} toneMapped={false} />
      </instancedMesh>
    </>
  )
}
