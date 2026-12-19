import { useMemo } from 'react'
import * as THREE from 'three'
import { useTexture } from '@react-three/drei'
import { Instances } from './Billboards'
import { sampleCurve } from '../island/Circuit'
import { track, lots, billboardSpots } from './layout'

/*
 * Four-sided LED ad pillars on the pavement beside the track: black base and cap,
 * a glowing screen on every face, each face showing a different ad.
 */

const N = 900
const W = 3 // pillar width
const BASE = 1.6
const SCREEN = 7.5
const CAP = 1
const ADS = { beauty: 600 / 1100, popsicle: 0.46, immersive: 0.62, burger: 0.53, tea: 0.95 } // width / height

function useSpots() {
  return useMemo(() => {
    const s = sampleCurve(track, N, true, { bridges: false })
    const boards = billboardSpots(s).map((b) => b.i)
    const all = lots()
    const murals = all.filter((l) => l.kind.startsWith('mural:'))
    const straight = (i) => {
      for (let k = -6; k <= 6; k++) if (Math.abs(s.curv[(i + k + N) % N]) > 0.004) return false
      return true
    }
    const out = []
    let k = 0
    for (let i = 8; i < N; i += 10) {
      if (!straight(i)) continue
      for (const side of [1, -1]) {
        if (side === 1 && boards.some((b) => Math.abs(b - i) < 14)) continue
        const p = s.pts[i]
        const sd = s.sides[i]
        const x = p.x + sd.x * side * 10
        const z = p.z + sd.y * side * 10
        if (murals.some((m) => Math.hypot(m.x - x, m.z - z) < 30)) continue
        if (!all.some((l) => Math.hypot(l.x - (p.x + sd.x * side * 22.5), l.z - (p.z + sd.y * side * 22.5)) < 14)) continue
        if (k++ % 2) continue // every other free spot
        out.push({ x, z, rot: Math.atan2(sd.x, sd.y) })
      }
    }
    return out
  }, [])
}

function Faces({ ad, items }) {
  const base = useTexture(`/models/night/ads/${ad}.jpg`)
  // crop the ad to the tall screen (cover-fit), on a copy so the billboards keep the whole picture
  const map = useMemo(() => {
    const t = base.clone()
    t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = 8
    const rx = ad === 'immersive' ? 0.85 : Math.min(1, W / SCREEN / ADS[ad]) // keep the React Immersive name whole
    t.repeat.set(rx, 1)
    t.offset.set((1 - rx) / 2, 0)
    t.needsUpdate = true
    return t
  }, [base, ad])
  const geo = useMemo(() => new THREE.PlaneGeometry(W, SCREEN).translate(0, BASE + SCREEN / 2, W / 2 + 0.02), [])
  return (
    <Instances geometry={geo} items={items}>
      <meshBasicMaterial map={map} color="#dadada" toneMapped={false} />
    </Instances>
  )
}

export default function LedPillars() {
  const spots = useSpots()
  const names = Object.keys(ADS)
  const { faces, body } = useMemo(() => {
    const faces = new Map()
    spots.forEach((p, n) => {
      for (let f = 0; f < 4; f++) {
        const ad = names[(n + f) % names.length]
        faces.set(ad, [...(faces.get(ad) ?? []), { x: p.x, z: p.z, rot: p.rot + (f * Math.PI) / 2 }])
      }
    })
    const body = new THREE.BoxGeometry(W, BASE + SCREEN + CAP, W).translate(0, (BASE + SCREEN + CAP) / 2, 0)
    return { faces: [...faces], body }
  }, [spots]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      <Instances geometry={body} items={spots} castShadow>
        <meshStandardMaterial color="#0e0f13" metalness={0.4} roughness={0.5} />
      </Instances>
      {faces.map(([ad, items]) => (
        <Faces key={ad} ad={ad} items={items} />
      ))}
    </>
  )
}
