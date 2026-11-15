import { useMemo } from 'react'
import * as THREE from 'three'
import { useTexture } from '@react-three/drei'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { Instances } from './Billboards'
import { lots } from './layout'

/*
 * Tall buildings beside the track with one giant ad covering the front wall (like a building-wrap ad):
 * glowing gold frame round the ad, lit shopfronts along the street, lit windows on the sides.
 * The front faces local -z, the same way the offices are turned to the street.
 */

const ASPECT = { beauty: 600 / 1100, mix: 0.62, burger: 0.53, popsicle: 0.46 } // ad width / height
const SHOPS = 6 // height of the shop floor under the ad

function windowsTexture() {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const ctx = c.getContext('2d')
  ctx.fillStyle = '#23252d'
  ctx.fillRect(0, 0, 128, 128)
  for (let y = 0; y < 4; y++)
    for (let x = 0; x < 4; x++) {
      const lit = (x * 7 + y * 3) % 5 < 2
      ctx.fillStyle = lit ? '#ffcf8a' : '#11141c'
      ctx.fillRect(x * 32 + 7, y * 32 + 9, 18, 15)
    }
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

function shopsTexture() {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 64
  const ctx = c.getContext('2d')
  ctx.fillStyle = '#121318'
  ctx.fillRect(0, 0, 512, 64)
  const signs = ['#ff3b5c', '#ffb703', '#00e5ff', '#ff3b5c']
  for (let k = 0; k < 4; k++) {
    const x = 10 + k * 126
    ctx.fillStyle = signs[k]
    ctx.fillRect(x, 6, 106, 9) // shop sign
    ctx.fillStyle = '#ffe2b0'
    ctx.fillRect(x, 22, 106, 38) // lit window
    ctx.fillStyle = '#2a2018'
    ctx.fillRect(x + 50, 22, 6, 38)
  }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

function buildMural(ad, B) {
  const mw = B - 2
  const mh = mw / ASPECT[ad]
  const H = SHOPS + mh + 2
  const front = -B / 2 - 0.03
  const cy = SHOPS + mh / 2
  const body = new THREE.BoxGeometry(B, H, B).translate(0, H / 2, 0)
  // stretch the window texture so each tile is about 4 m
  const uv = body.attributes.uv
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (B / 4), uv.getY(i) * (i < 8 || i >= 16 ? H / 4 : B / 4))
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
  const shops = new THREE.PlaneGeometry(B - 1, SHOPS - 1.5).rotateY(Math.PI).translate(0, (SHOPS - 1.5) / 2 + 0.3, front)
  return { body, screen, frame, shops }
}

function Mural({ ad, items, B, windows, shops }) {
  const map = useTexture(`/models/night/ads/${ad}.jpg`)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 8
  const g = useMemo(() => buildMural(ad, B), [ad, B])
  return (
    <>
      <Instances geometry={g.body} items={items} castShadow receiveShadow>
        <meshStandardMaterial map={windows} emissiveMap={windows} emissive="#ffffff" emissiveIntensity={0.55} roughness={0.8} />
      </Instances>
      <Instances geometry={g.screen} items={items}>
        <meshBasicMaterial map={map} color="#dcdcdc" toneMapped={false} />
      </Instances>
      <Instances geometry={g.frame} items={items}>
        <meshBasicMaterial color="#ffd89a" toneMapped={false} />
      </Instances>
      <Instances geometry={g.shops} items={items}>
        <meshBasicMaterial map={shops} toneMapped={false} />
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
  const windows = useMemo(windowsTexture, [])
  const shops = useMemo(shopsTexture, [])
  return groups.map(([ad, items]) => <Mural key={ad} ad={ad} items={items} B={B} windows={windows} shops={shops} />)
}
