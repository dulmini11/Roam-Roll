import { useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { sampleCurve, strip, wallVar, Tyres } from '../island/Circuit'
import { track, ROAD_WIDTH } from './layout'

const N = 900

/** Where the concrete walls stand: they step back a little at corners */
export function roadside(s) {
  const corner = (i) => Math.abs(s.curv[i % s.n]) > 0.01
  return { corner, wallAt: (i) => ROAD_WIDTH / 2 + (corner(i) ? 3.2 : 1.6) }
}

/** Street circuit: asphalt, lines, kerbs, concrete walls with red/white tops, tyre stacks, rows of lamps */
export default function NightTrack() {
  const parts = useMemo(() => {
    const s = sampleCurve(track, N, true, { bridges: false })
    const half = ROAD_WIDTH / 2
    const { corner, wallAt } = roadside(s)
    const kerb = (i) => (corner(i) ? 1.4 : 0)
    const red = new THREE.Color('#e2453f')
    const white = new THREE.Color('#ffffff')
    const stripe = (i) => (Math.floor(i / 2) % 2 ? red : white)
    const always = () => true

    // tyre stacks against the wall on the outside of corners
    const tyres = []
    for (let i = 0; i < N; i += 1) {
      if (!corner(i)) continue
      const side = s.curv[i] > 0 ? -1 : 1
      const off = side * (wallAt(i) - 0.4)
      const p = s.pts[i]
      const sd = s.sides[i]
      for (let h = 0; h < 3; h++) tyres.push({ x: p.x + sd.x * off, z: p.z + sd.y * off, y: 0.12 + h * 0.24, top: h === 2, stripe: Math.floor(i / 2) % 2 })
    }

    // lamp posts on both sides every ~19 m, arms over the track
    const lamps = []
    for (let i = 0; i < N; i += 10)
      for (const side of [-1, 1]) {
        const off = side * (wallAt(i) + 0.8)
        const p = s.pts[i]
        lamps.push({ x: p.x + s.sides[i].x * off, z: p.z + s.sides[i].y * off, rot: Math.atan2(-s.sides[i].x * side, -s.sides[i].y * side) })
      }

    return {
      asphalt: strip(s, { from: () => -half, to: () => half, lift: 0.08 }),
      apron: strip(s, { from: (i) => -wallAt(i), to: wallAt, lift: 0.05 }),
      lineL: strip(s, { from: () => half - 0.6, to: () => half - 0.3, lift: 0.1 }),
      lineR: strip(s, { from: () => -half + 0.3, to: () => -half + 0.6, lift: 0.1 }),
      kerbL: strip(s, { from: () => half, to: (i) => half + kerb(i), lift: 0.09, colorAt: stripe }),
      kerbR: strip(s, { from: (i) => -half - kerb(i), to: () => -half, lift: 0.09, colorAt: stripe }),
      wallL: wallVar(s, wallAt, () => 0, () => 1.1, always),
      wallR: wallVar(s, (i) => -wallAt(i), () => 0, () => 1.1, always),
      capL: wallVar(s, (i) => wallAt(i) - 0.01, () => 0.9, () => 1.12, always),
      capR: wallVar(s, (i) => -wallAt(i) + 0.01, () => 0.9, () => 1.12, always),
      tyres,
      lamps,
    }
  }, [])

  return (
    <group>
      <mesh geometry={parts.apron} receiveShadow>
        <meshStandardMaterial color="#26272e" roughness={0.9} />
      </mesh>
      {/* slightly glossy asphalt catches the lamp glow */}
      <mesh geometry={parts.asphalt} receiveShadow>
        <meshStandardMaterial color="#2b2a31" roughness={0.45} metalness={0.25} />
      </mesh>
      {['lineL', 'lineR'].map((k) => (
        <mesh key={k} geometry={parts[k]}>
          <meshStandardMaterial color="#e8e8e8" emissive="#555555" />
        </mesh>
      ))}
      {['kerbL', 'kerbR'].map((k) => (
        <mesh key={k} geometry={parts[k]}>
          <meshStandardMaterial vertexColors roughness={0.7} />
        </mesh>
      ))}
      {['wallL', 'wallR'].map((k) => (
        <mesh key={k} geometry={parts[k]} castShadow receiveShadow>
          <meshStandardMaterial color="#9ea1a8" roughness={0.8} side={THREE.DoubleSide} />
        </mesh>
      ))}
      {['capL', 'capR'].map((k) => (
        <mesh key={k} geometry={parts[k]}>
          <meshStandardMaterial color="#e2453f" emissive="#5a0a0a" side={THREE.DoubleSide} />
        </mesh>
      ))}
      <Tyres items={parts.tyres} />
      <TrackLamps items={parts.lamps} />
      <LampPools items={parts.lamps} />
    </group>
  )
}

// street-race lamp posts: pole, arm over the track, glowing lamp
function TrackLamps({ items }) {
  const pole = useRef()
  const arm = useRef()
  const lamp = useRef()
  const g = useMemo(
    () => ({
      pole: new THREE.CylinderGeometry(0.12, 0.18, 9, 6).translate(0, 4.5, 0),
      arm: new THREE.BoxGeometry(0.16, 0.16, 4.4).translate(0, 9, 2.1),
      lamp: new THREE.BoxGeometry(0.7, 0.22, 1).translate(0, 8.85, 4.1),
    }),
    []
  )
  useLayoutEffect(() => {
    const d = new THREE.Object3D()
    items.forEach((l, i) => {
      d.position.set(l.x, 0, l.z)
      d.rotation.set(0, l.rot, 0)
      d.updateMatrix()
      for (const r of [pole, arm, lamp]) r.current.setMatrixAt(i, d.matrix)
    })
    for (const r of [pole, arm, lamp]) {
      r.current.instanceMatrix.needsUpdate = true
      r.current.computeBoundingSphere()
    }
  }, [items])
  return (
    <>
      <instancedMesh ref={pole} args={[g.pole, undefined, items.length]}>
        <meshStandardMaterial color="#3a3d46" metalness={0.5} roughness={0.5} />
      </instancedMesh>
      <instancedMesh ref={arm} args={[g.arm, undefined, items.length]}>
        <meshStandardMaterial color="#3a3d46" metalness={0.5} roughness={0.5} />
      </instancedMesh>
      <instancedMesh ref={lamp} args={[g.lamp, undefined, items.length]}>
        <meshStandardMaterial color="#fff4d6" emissive="#ffe2a0" emissiveIntensity={3} toneMapped={false} />
      </instancedMesh>
    </>
  )
}

// warm pools of light on the asphalt under each lamp (a soft glow texture, no real lights needed)
function LampPools({ items }) {
  const ref = useRef()
  const { geo, tex } = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = c.height = 128
    const ctx = c.getContext('2d')
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
    g.addColorStop(0, 'rgba(255,214,150,0.26)')
    g.addColorStop(0.45, 'rgba(255,190,120,0.09)')
    g.addColorStop(1, 'rgba(255,170,100,0)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 128, 128)
    const tex = new THREE.CanvasTexture(c)
    tex.colorSpace = THREE.SRGBColorSpace
    return { geo: new THREE.PlaneGeometry(12, 12).rotateX(-Math.PI / 2), tex }
  }, [])
  useLayoutEffect(() => {
    const d = new THREE.Object3D()
    items.forEach((l, i) => {
      d.position.set(l.x + Math.sin(l.rot) * 5, 0.13, l.z + Math.cos(l.rot) * 5)
      d.updateMatrix()
      ref.current.setMatrixAt(i, d.matrix)
    })
    ref.current.instanceMatrix.needsUpdate = true
    ref.current.computeBoundingSphere()
  }, [items])
  return (
    <instancedMesh ref={ref} args={[geo, undefined, items.length]} renderOrder={1}>
      <meshBasicMaterial map={tex} transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} fog={false} />
    </instancedMesh>
  )
}
