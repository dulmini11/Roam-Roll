import { useMemo } from 'react'
import * as THREE from 'three'
import { along, cuts, onTable, DIVIDERS, sampleAt } from './MiniTrack'
import { TABLE, FLOOR_Y, WHEEL } from './layout'

// the painted table top and the light map cover this area
const W = 304
const D = 428
const PX = 4.6 // canvas pixels per metre

const RINGS = [[-54, 104], [-32, 121]] // red/white display circles

function canvas(scale) {
  const c = document.createElement('canvas')
  c.width = W * scale
  c.height = D * scale
  const ctx = c.getContext('2d')
  ctx.scale(scale, scale)
  ctx.translate(W / 2, D / 2)
  return [c, ctx]
}
const path = (ctx, pts, close) => {
  ctx.beginPath()
  pts.forEach(([x, z], i) => (i ? ctx.lineTo(x, z) : ctx.moveTo(x, z)))
  if (close) ctx.closePath()
}
const xz = (pts) => pts.map((p) => [p.x, p.z])

// table paint: bright blue round the outside, a dark infield, blue run-off with a dark pinstripe beside the roads
function paint() {
  const [c, ctx] = canvas(PX)
  ctx.fillStyle = '#0689b2'
  ctx.fillRect(-W / 2, -D / 2, W, D)
  ctx.lineJoin = ctx.lineCap = 'round'
  const line = (a, b, off, w, color) => {
    ctx.lineWidth = w
    ctx.strokeStyle = color
    path(ctx, xz(along(a, b, off, 0, 4)), false)
    ctx.stroke()
  }
  // dark infield inside the outer roads
  ctx.fillStyle = '#1f2329'
  path(ctx, inset(0.86), true)
  ctx.fill()
  // dark pinstripes in the outer blue
  line(0, sampleAt(128, 60), -14, 1.5, '#0d1116')
  line(sampleAt(100, 188), sampleAt(-60, 182), -14, 1.5, '#0d1116')
  line(sampleAt(-130, -20), 1999, -14, 1.5, '#0d1116')
  // blue run-off beside the inner roads and along the outer straights
  for (const [a, b] of onTable) {
    line(a, b, 0, 25, '#0689b2')
    line(a, b, 11.2, 0.7, '#0d1116')
  }
  // blue flashes on the infield
  ctx.fillStyle = '#0689b2'
  path(ctx, [[60, -58], [64, -54], [66, 60], [60, 88], [57, 82], [60, 10]], true)
  ctx.fill()
  path(ctx, [[-72, -30], [-66, -28], [-58, 0], [-60, 66], [-72, 92], [-70, 60], [-72, 0]], true)
  ctx.fill()
  // plaza inside the spiral
  for (const [r, color] of [[37, '#0689b2'], [32, '#0d1116'], [31, '#1f2329']]) {
    ctx.beginPath()
    ctx.arc(WHEEL.x, WHEEL.z, r, 0, Math.PI * 2)
    ctx.fillStyle = color
    ctx.fill()
  }
  // fine speckle, so the surfaces look like real mats and not flat colour
  for (let i = 0; i < 60000; i++) {
    ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.1)'
    ctx.fillRect((Math.random() - 0.5) * W, (Math.random() - 0.5) * D, 0.5, 0.5)
  }
  // targets
  for (const [x, z] of RINGS) {
    const n = 20
    for (let i = 0; i < n; i++) {
      ctx.beginPath()
      ctx.arc(x, z, 8, (i / n) * Math.PI * 2, ((i + 1) / n) * Math.PI * 2)
      ctx.lineWidth = 2.2
      ctx.strokeStyle = i % 2 ? '#d8322c' : '#f4f4f4'
      ctx.stroke()
    }
    ctx.beginPath()
    ctx.arc(x, z, 5.6, 0, Math.PI * 2)
    ctx.lineWidth = 0.5
    ctx.strokeStyle = '#9fb2bb'
    ctx.stroke()
  }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

// light the neon throws on the table: many soft wide strokes, added over road and paint
function glow() {
  const [c, ctx] = canvas(1.6)
  ctx.fillStyle = '#000'
  ctx.fillRect(-W / 2, -D / 2, W, D)
  ctx.lineJoin = ctx.lineCap = 'round'
  ctx.globalCompositeOperation = 'lighter'
  const lights = [
    [TABLE, true, 1],
    ...DIVIDERS.map(([a, b, off]) => [xz(along(a, b, off, 0, 4)), false, 0.8]),
  ]
  for (const [pts, close, k] of lights)
    for (let i = 0; i < 26; i++) {
      ctx.lineWidth = 2 + 42 * (i / 26) ** 1.5
      ctx.strokeStyle = `rgba(0,${Math.round(105 * k)},${Math.round(150 * k)},0.055)`
      path(ctx, pts, close)
      ctx.stroke()
    }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

const inset = (k) => TABLE.map(([x, z]) => [x * k, z * k])

function prism(points, depth) {
  const shape = new THREE.Shape(points.map(([x, z]) => new THREE.Vector2(x, -z)))
  return new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false }).rotateX(-Math.PI / 2)
}

// side skirt with continuous uv so the chequers run round the table
function skirt(y0, y1, tile) {
  const pos = []
  const uv = []
  let d = 0
  const v = (y1 - y0) / tile
  TABLE.forEach(([ax, az], i) => {
    const [bx, bz] = TABLE[(i + 1) % TABLE.length]
    const e = d + Math.hypot(bx - ax, bz - az)
    pos.push(ax, y0, az, bx, y0, bz, ax, y1, az, ax, y1, az, bx, y0, bz, bx, y1, bz)
    uv.push(d / tile, 0, e / tile, 0, d / tile, v, d / tile, v, e / tile, 0, e / tile, v)
    d = e
  })
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.computeVertexNormals()
  return g
}

function chequer() {
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const ctx = c.getContext('2d')
  ctx.fillStyle = '#08090b'
  ctx.fillRect(0, 0, 64, 64)
  ctx.fillStyle = '#b9c4ca'
  ctx.fillRect(3, 3, 26, 26)
  ctx.fillRect(35, 35, 26, 26)
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

/** The race table: painted top, neon rail round the edge, chequered sides, dark base */
export default function Table() {
  const m = useMemo(() => {
    const edge = TABLE.map(([x, z]) => new THREE.Vector3(x, 2.3, z))
    // straight neon segments with round joints, so the corners stay crisp like the photo
    const segs = edge.map((a, i) => {
      const b = edge[(i + 1) % edge.length]
      return { mid: a.clone().lerp(b, 0.5), len: a.distanceTo(b), rot: Math.atan2(b.x - a.x, b.z - a.z), a }
    })
    const outline = new THREE.Shape(TABLE.map(([x, z]) => new THREE.Vector2(x, -z)))
    // the underpass is a real cut through the table top
    outline.holes = cuts.map((pts) => new THREE.Path(pts.map((p) => new THREE.Vector2(p.x, -p.z))))
    const top = new THREE.ShapeGeometry(outline)
    const p = top.attributes.position
    const uv = top.attributes.uv
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / W + 0.5, p.getY(i) / D + 0.5)
    top.rotateX(-Math.PI / 2)
    return { segs, top, paint: paint(), glow: glow(), slab: prism(inset(0.998), 4), base: prism(inset(0.86), -FLOOR_Y - 30), skirt: skirt(-30, 1.6, 7), tex: chequer() }
  }, [])
  return (
    <group>
      <mesh geometry={m.top} receiveShadow>
        <meshStandardMaterial map={m.paint} roughness={0.6} />
      </mesh>
      <mesh geometry={m.top} position-y={0.3} renderOrder={1}>
        <meshBasicMaterial map={m.glow} transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} fog={false} />
      </mesh>
      <mesh geometry={m.skirt}>
        <meshStandardMaterial map={m.tex} roughness={0.5} side={THREE.DoubleSide} />
      </mesh>
      <mesh geometry={m.slab} position-y={-31}>
        <meshStandardMaterial color="#08090b" />
      </mesh>
      <mesh geometry={m.base} position-y={FLOOR_Y}>
        <meshStandardMaterial color="#0b0c10" roughness={0.6} />
      </mesh>
      {m.segs.map((s, i) => (
        <group key={i}>
          <mesh position={[s.mid.x, 0.9, s.mid.z]} rotation-y={s.rot}>
            <boxGeometry args={[1.5, 2, s.len + 1]} />
            <meshStandardMaterial color="#0b0d11" roughness={0.4} metalness={0.4} />
          </mesh>
          <mesh position={s.mid} rotation-y={s.rot}>
            <boxGeometry args={[0.8, 0.8, s.len]} />
            <meshBasicMaterial color={[0.6, 2.4, 3.2]} toneMapped={false} />
          </mesh>
          <mesh position={s.a}>
            <sphereGeometry args={[0.5, 10, 8]} />
            <meshBasicMaterial color={[0.6, 2.4, 3.2]} toneMapped={false} />
          </mesh>
        </group>
      ))}
    </group>
  )
}
