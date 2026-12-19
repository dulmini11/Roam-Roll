import { useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useTexture } from '@react-three/drei'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { sampleCurve } from '../island/Circuit'
import { track, billboardSpots } from './layout'

/*
 * Roadside billboards with lit ad screens, built to look like the reference picture.
 * Each style is a few merged meshes (frame, lamps, screen, glow on the road), drawn once per copy.
 * The board faces +z; its pole stands at the origin.
 */

const box = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z)
const cyl = (r, h, x = 0, y = 0, z = 0, seg = 12) => new THREE.CylinderGeometry(r, r, h, seg).translate(x, y + h / 2, z)

// a service ladder up one side of a board
function ladder(x, y0, y1, z) {
  const parts = [box(0.07, y1 - y0, 0.07, x, (y0 + y1) / 2, z - 0.25), box(0.07, y1 - y0, 0.07, x, (y0 + y1) / 2, z + 0.25)]
  for (let y = y0 + 0.4; y < y1; y += 0.55) parts.push(box(0.05, 0.05, 0.5, x, y, z))
  return parts
}

// spot lamps on arms above the board, leaning out over the screen
function spotLamps(n, w, top, frame, glow) {
  for (let k = 0; k < n; k++) {
    const x = n === 1 ? 0 : -w / 2 + (w * (k + 0.5)) / n
    frame.push(box(0.12, 0.6, 0.12, x, top + 0.3, 0.2), box(0.1, 0.1, 1.3, x, top + 0.6, 0.8), box(0.75, 0.3, 0.5, x, top + 0.62, 1.45))
    glow.push(box(0.6, 0.05, 0.38, x, top + 0.46, 1.45))
  }
}

// screen size (m), height of the screen's bottom edge, and colour of the light it throws on the road
const STYLES = {
  popsicle: { w: 5, h: 10.8, bottom: 2.6, light: '#1fd6d9' },
  tea: { w: 9, h: 9.4, bottom: 6, light: '#3fd04c' },
  immersive: { w: 6, h: 9.7, bottom: 5, light: '#22d8f0' },
  react: { w: 14, h: 7.2, bottom: 6.5, light: '#4d7bff' },
  burger: { w: 5, h: 9.4, bottom: 2, light: '#ff9a2e' },
  drink: { w: 13, h: 7.6, bottom: 6.5, light: '#ff3b2e' },
  code: { w: 16, h: 8, bottom: 7.5, light: '#5b6cff' },
}

function buildStyle(ad) {
  const { w, h, bottom } = STYLES[ad]
  const top = bottom + h
  const cy = bottom + h / 2
  const frame = []
  const glow = []
  let screen = new THREE.PlaneGeometry(w, h).translate(0, cy, ad === 'code' ? 0.38 : 0.33)

  if (ad === 'popsicle') {
    // deep lightbox cabinet on a plinth, ladder rungs down the side
    frame.push(box(w + 0.7, h + 0.7, 1.6, 0, cy, -0.5), box(w * 0.9, bottom, 1.9, 0, bottom / 2, -0.5))
    frame.push(...ladder(-w / 2 - 0.55, bottom, top, -0.5))
  } else if (ad === 'tea') {
    // square board on a catwalk, side ladder, three spot lamps
    frame.push(box(w + 0.6, h + 0.6, 0.6, 0, cy, 0))
    frame.push(box(w + 1.4, 0.22, 2, 0, bottom - 0.55, 0.6), box(w + 1.4, 0.06, 0.06, 0, bottom + 0.4, 1.55))
    for (let x = -w / 2 - 0.6; x <= w / 2 + 0.7; x += (w + 1.2) / 4) frame.push(box(0.06, 0.95, 0.06, x, bottom - 0.05, 1.55))
    frame.push(box(1.7, bottom - 0.6, 1.2, 0, (bottom - 0.6) / 2, 0), box(3, 0.9, 2.2, 0, 0.45, 0))
    frame.push(...ladder(-w / 2 - 0.55, 0.9, top, 0))
    spotLamps(3, w, top, frame, glow)
  } else if (ad === 'immersive') {
    // pole sign with a light bar along the top
    frame.push(box(w + 0.5, h + 0.5, 0.6, 0, cy, 0), box(w + 0.6, 0.32, 0.6, 0, top + 0.75, 0.55))
    frame.push(box(0.1, 0.8, 0.1, -w / 3, top + 0.4, 0.3), box(0.1, 0.8, 0.1, w / 3, top + 0.4, 0.3))
    glow.push(box(w + 0.4, 0.05, 0.45, 0, top + 0.58, 0.55))
    frame.push(cyl(0.45, bottom - 0.2, 0, 0, 0), box(1.6, 0.35, 1.6, 0, 0.17, 0), box(1.4, 0.5, 0.9, 0, bottom - 0.2, 0))
  } else if (ad === 'react') {
    // wide board, five spot lamps, one thick round pole
    frame.push(box(w + 0.6, h + 0.6, 0.6, 0, cy, 0), box(w + 0.4, 0.4, 1, 0, bottom - 0.45, 0))
    frame.push(...ladder(-w / 2 - 0.5, bottom, top, 0))
    frame.push(cyl(0.75, bottom - 0.5, 0, 0, 0, 16), cyl(1.25, 0.4, 0, 0, 0, 16))
    spotLamps(5, w, top, frame, glow)
  } else if (ad === 'burger') {
    // rounded cabinet, curved canopy light on top, short pedestal
    frame.push(new RoundedBoxGeometry(w + 0.8, h + 0.8, 1.2, 4, 0.55).translate(0, cy, -0.3))
    frame.push(box(w + 0.9, 0.22, 1.7, 0, top + 0.75, 0.4), box(0.12, 0.7, 0.12, 0, top + 0.4, -0.2))
    glow.push(box(w + 0.6, 0.05, 1.4, 0, top + 0.62, 0.4))
    frame.push(box(w * 0.45, bottom, 0.9, 0, bottom / 2, -0.3), box(w * 0.95, 0.3, 1.8, 0, 0.15, -0.3))
    // rounded screen, uvs spread over the shape
    const r = 0.35
    const s = new THREE.Shape()
    s.moveTo(-w / 2 + r, -h / 2)
    s.lineTo(w / 2 - r, -h / 2)
    s.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r)
    s.lineTo(w / 2, h / 2 - r)
    s.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2)
    s.lineTo(-w / 2 + r, h / 2)
    s.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r)
    s.lineTo(-w / 2, -h / 2 + r)
    s.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2)
    screen = new THREE.ShapeGeometry(s, 6)
    const pos = screen.attributes.position
    const uv = screen.attributes.uv
    for (let k = 0; k < pos.count; k++) uv.setXY(k, pos.getX(k) / w + 0.5, pos.getY(k) / h + 0.5)
    screen.translate(0, cy, 0.31)
  } else if (ad === 'drink') {
    // wide board on a truss, four spot lamps, sturdy column
    frame.push(box(w + 0.6, h + 0.6, 0.6, 0, cy, 0))
    frame.push(box(w * 0.85, 0.25, 0.25, 0, bottom - 0.5, 0.35), box(w * 0.85, 0.25, 0.25, 0, bottom - 0.5, -0.35))
    for (let x = -w * 0.42; x <= w * 0.43; x += w * 0.85 / 6) frame.push(box(0.15, 0.6, 0.8, x, bottom - 0.4, 0))
    frame.push(box(1.6, bottom - 0.6, 1.1, 0, (bottom - 0.6) / 2, 0), box(3.2, 0.8, 2, 0, 0.4, 0))
    spotLamps(4, w, top, frame, glow)
  }

  if (ad === 'code') {
    // big wide board on a catwalk with a railing, three lamps on long arms, one thick pole
    frame.push(box(w + 0.6, h + 0.6, 0.7, 0, cy, 0))
    frame.push(box(w + 2, 0.25, 2.2, 0, bottom - 0.6, 0.7), box(w + 2, 0.06, 0.06, 0, bottom + 0.45, 1.75))
    for (let x = -w / 2 - 1; x <= w / 2 + 1.01; x += (w + 2) / 8) frame.push(box(0.06, 1.05, 0.06, x, bottom - 0.05, 1.75))
    frame.push(box(w * 0.7, 0.5, 0.6, 0, bottom - 1, 0))
    frame.push(cyl(0.85, bottom - 1, 0, 0, 0, 16), cyl(1.4, 0.4, 0, 0, 0, 16))
    for (const x of [-w / 3, 0, w / 3]) {
      frame.push(box(0.12, 0.12, 2.4, x, top + 1.1, 1.0), box(0.12, 1.2, 0.12, x, top + 0.5, -0.1), box(1, 0.3, 0.6, x, top + 1.15, 2.2))
      glow.push(box(0.85, 0.05, 0.45, x, top + 0.98, 2.2))
    }
  }

  return {
    frame: mergeGeometries(frame.map((g) => g.toNonIndexed()), false),
    glow: glow.length ? mergeGeometries(glow.map((g) => g.toNonIndexed()), false) : null,
    screen,
  }
}

export function Instances({ geometry, items, children, ...props }) {
  const ref = useRef()
  useLayoutEffect(() => {
    const d = new THREE.Object3D()
    items.forEach((it, i) => {
      d.position.set(it.x, 0, it.z)
      d.rotation.set(0, it.rot, 0)
      d.updateMatrix()
      ref.current.setMatrixAt(i, d.matrix)
    })
    ref.current.instanceMatrix.needsUpdate = true
    ref.current.computeBoundingSphere()
  }, [items])
  return (
    <instancedMesh ref={ref} args={[geometry, undefined, items.length]} {...props}>
      {children}
    </instancedMesh>
  )
}

// coloured light the screen throws on the pavement and track in front of it
function useGlowTexture() {
  return useMemo(() => {
    const c = document.createElement('canvas')
    c.width = c.height = 128
    const ctx = c.getContext('2d')
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
    g.addColorStop(0, 'rgba(255,255,255,0.32)')
    g.addColorStop(0.5, 'rgba(255,255,255,0.1)')
    g.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 128, 128)
    return new THREE.CanvasTexture(c)
  }, [])
}

function Billboard({ ad, items, glowTex }) {
  const parts = useMemo(() => buildStyle(ad), [ad])
  const map = useTexture(`/models/night/ads/${ad}.jpg`)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 8
  const { w, light } = STYLES[ad]
  const pool = useMemo(() => new THREE.PlaneGeometry(w + 8, 11).rotateX(-Math.PI / 2).translate(0, 0.14, 5), [w])
  return (
    <>
      <Instances geometry={parts.frame} items={items} castShadow>
        <meshStandardMaterial color="#24262d" metalness={0.6} roughness={0.45} />
      </Instances>
      {parts.glow && (
        <Instances geometry={parts.glow} items={items}>
          <meshBasicMaterial color="#fff2d6" toneMapped={false} />
        </Instances>
      )}
      <Instances geometry={parts.screen} items={items}>
        {/* the ad lights itself, a little under full white so only its brightest parts bloom */}
        <meshBasicMaterial map={map} color="#d9d9d9" toneMapped={false} />
      </Instances>
      <Instances geometry={pool} items={items} renderOrder={1}>
        <meshBasicMaterial map={glowTex} color={light} transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </Instances>
    </>
  )
}

export function useBillboardSpots() {
  return useMemo(() => billboardSpots(sampleCurve(track, 900, true, { bridges: false })), [])
}

/** Six ad billboards from the picture, each standing in three places along one side of the track */
export default function Billboards() {
  const spots = useBillboardSpots()
  const glowTex = useGlowTexture()
  const byAd = useMemo(() => {
    const m = new Map()
    for (const s of spots) m.set(s.ad, [...(m.get(s.ad) ?? []), s])
    return [...m]
  }, [spots])
  return byAd.map(([ad, items]) => <Billboard key={ad} ad={ad} items={items} glowTex={glowTex} />)
}
