import { useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useGLTF, useTexture } from '@react-three/drei'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import InstancedParts from '../shared/InstancedParts'
import { bakeParts, meshesUnder, normalizeParts } from '../shared/kit'
import { sampleCurve } from '../island/Circuit'
import { track, lots, billboardSpots } from './layout'

/*
 * Side signs that stick straight out of the building fronts on both sides of the track,
 * so their faces look straight at you as you drive down the road:
 *  - English neon blade signs (HOTEL, BAR, ...), lit both sides
 *  - lightboxes showing the tall ads from the billboards
 *  - a few big "We Are Watching" poster signs
 */

const N = 900
const WALL = 11.4 // distance from the track centre to the building fronts

const WORDS = ['HOTEL', 'BAR', 'DINER', 'MOTEL', 'PIZZA', 'CLUB', 'ARCADE', 'COFFEE', 'OPEN', 'CINEMA', 'NOODLE', 'DANCE']
const NEON = ['#ff2e88', '#00e5ff', '#ffb703', '#a855f7', '#22ff88', '#ff4d4d']
const BOX_ADS = { popsicle: 0.46, immersive: 0.62, burger: 0.53, beauty: 600 / 1100 } // tall ads only: width / height

const BLADE = { h: 6.4, p: 2.6, t: 0.45, y0: 3.8 } // neon blade: height, how far it sticks out, thickness, bottom
const BOX = { h: 8.5, t: 0.7, y0: 3.6 } // ad lightbox: big, so it reads from far down the road

function useSpots() {
  return useMemo(() => {
    const s = sampleCurve(track, N, true, { bridges: false })
    const boards = billboardSpots(s).map((b) => b.i)
    const built = lots()
    const straight = (i) => {
      for (let k = -6; k <= 6; k++) if (Math.abs(s.curv[(i + k + N) % N]) > 0.004) return false
      return true
    }
    const words = new Map()
    const ads = new Map()
    const watching = []
    let k = 0
    for (let i = 5; i < N; i += 10) {
      if (!straight(i)) continue
      for (const side of [1, -1]) {
        // the billboards already stand on the left side here
        if (side === 1 && boards.some((b) => Math.abs(b - i) < 12)) continue
        const p = s.pts[i]
        const sd = s.sides[i]
        // only where a building stands right behind
        if (!built.some((l) => Math.hypot(l.x - (p.x + sd.x * side * 22.5), l.z - (p.z + sd.y * side * 22.5)) < 14)) continue
        const spot = {
          x: p.x + sd.x * side * WALL,
          z: p.z + sd.y * side * WALL,
          rot: Math.atan2(-sd.x * side, -sd.y * side), // local +z points out to the track
        }
        k++
        if (side === -1 && k % 11 === 5 && watching.length < 3) {
          const off = WALL - 0.8
          watching.push({ x: p.x - sd.x * off, z: p.z - sd.y * off, rot: Math.atan2(sd.x, sd.y), scale: 9 })
        } else if (k % 3 === 0) {
          const ad = Object.keys(BOX_ADS)[(k / 3) % 4]
          ads.set(ad, [...(ads.get(ad) ?? []), spot])
        } else {
          const w = WORDS[(k * 7) % WORDS.length]
          words.set(w, [...(words.get(w) ?? []), spot])
        }
      }
    }
    return { words: [...words], ads: [...ads], watching }
  }, [])
}

// a blade: dark body sticking out of the wall, with the same picture on both broad faces
function bladeGeometry(h, p, t, y0) {
  const cy = y0 + h / 2
  const body = new THREE.BoxGeometry(t, h, p).translate(0, cy, p / 2)
  const arms = [y0 + 0.5, y0 + h - 0.5].map((y) => new THREE.BoxGeometry(0.12, 0.12, 0.5).translate(0, y, -0.1))
  const faces = mergeGeometries([
    new THREE.PlaneGeometry(p - 0.08, h - 0.08).rotateY(Math.PI / 2).translate(t / 2 + 0.01, cy, p / 2),
    new THREE.PlaneGeometry(p - 0.08, h - 0.08).rotateY(-Math.PI / 2).translate(-t / 2 - 0.01, cy, p / 2),
  ])
  return { body: mergeGeometries([body, ...arms].map((g) => g.toNonIndexed())), faces }
}

// neon lettering stacked down a dark panel, with a neon tube border
function wordTexture(word, color) {
  const W = 260
  const H = Math.round((W * BLADE.h) / BLADE.p)
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const ctx = c.getContext('2d')
  ctx.fillStyle = '#0a0c16'
  ctx.fillRect(0, 0, W, H)
  ctx.strokeStyle = color
  ctx.shadowColor = color
  ctx.shadowBlur = 18
  ctx.lineWidth = 8
  ctx.strokeRect(14, 14, W - 28, H - 28)
  const letters = word.split('')
  const step = (H - 80) / letters.length
  ctx.font = `800 ${Math.min(step * 0.86, 150)}px "Arial Black", Arial, sans-serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  letters.forEach((ch, i) => {
    const y = 40 + step * (i + 0.5)
    ctx.shadowBlur = 26
    ctx.fillStyle = color
    ctx.fillText(ch, W / 2, y)
    ctx.shadowBlur = 0
    ctx.fillStyle = '#ffffff' // hot white core of the tube
    ctx.globalAlpha = 0.55
    ctx.fillText(ch, W / 2, y)
    ctx.globalAlpha = 1
  })
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  return tex
}

function Instances({ geometry, items, children }) {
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
    <instancedMesh ref={ref} args={[geometry, undefined, items.length]}>
      {children}
    </instancedMesh>
  )
}

const bodyMaterial = <meshStandardMaterial color="#1b1d24" metalness={0.5} roughness={0.5} />

function WordBlades({ word, items, index }) {
  const geo = useMemo(() => bladeGeometry(BLADE.h, BLADE.p, BLADE.t, BLADE.y0), [])
  const tex = useMemo(() => wordTexture(word, NEON[index % NEON.length]), [word, index])
  return (
    <>
      <Instances geometry={geo.body} items={items}>
        {bodyMaterial}
      </Instances>
      <Instances geometry={geo.faces} items={items}>
        <meshBasicMaterial map={tex} toneMapped={false} />
      </Instances>
    </>
  )
}

function AdBoxes({ ad, items }) {
  const map = useTexture(`/models/night/ads/${ad}.jpg`)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 8
  const geo = useMemo(() => bladeGeometry(BOX.h, BOX.h * BOX_ADS[ad], BOX.t, BOX.y0), [ad])
  return (
    <>
      <Instances geometry={geo.body} items={items}>
        {bodyMaterial}
      </Instances>
      <Instances geometry={geo.faces} items={items}>
        <meshBasicMaterial map={map} color="#d9d9d9" toneMapped={false} />
      </Instances>
    </>
  )
}

// "We Are Watching" poster sign; its Japanese neon lettering is left out (the poster itself reads in English)
function Watching({ items }) {
  const scene = useGLTF('/models/night/watching.glb').scene
  const parts = useMemo(() => {
    const meshes = meshesUnder(scene).filter((m) => m.material?.name !== 'Sign_Glow')
    return normalizeParts(bakeParts(meshes, scene), { height: 1, alongZ: true })
  }, [scene])
  return <InstancedParts parts={parts} items={items} />
}

export default function NeonModels() {
  const { words, ads, watching } = useSpots()
  return (
    <>
      {words.map(([w, items], i) => (
        <WordBlades key={w} word={w} items={items} index={i} />
      ))}
      {ads.map(([ad, items]) => (
        <AdBoxes key={ad} ad={ad} items={items} />
      ))}
      <Watching items={watching} />
    </>
  )
}
