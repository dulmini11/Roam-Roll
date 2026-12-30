import { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { ContactShadows, Environment, Lightformer, MeshReflectorMaterial } from '@react-three/drei'
import * as THREE from 'three'
import CarModel from '../shared/CarModel'
import { getCarColor, getCarNumber } from '../shared/selectedCar'

const PEDESTAL_H = 0.28
const HERO = 1.4 // the centre car is shown bigger than life on the turntable

// row layout: wide screens spread the cars out, phones pack them closer so all three fit
function useRowLayout() {
  const aspect = useThree((s) => s.size.width / s.size.height)
  return aspect < 1.3 ? { spacing: 4.6, side: 0.45 } : { spacing: 7.4, side: 0.55 }
}

// a plain glowing material that changes smoothly to each car's colour; strength dims it
function GlowMaterial({ color, strength, ...props }) {
  const ref = useRef()
  const target = useMemo(() => new THREE.Color(color).multiplyScalar(strength), [color, strength])
  const first = useMemo(() => target.clone(), []) // eslint-disable-line react-hooks/exhaustive-deps
  useFrame((_, dt) => ref.current.color.lerp(target, 1 - Math.pow(0.02, dt)))
  return <meshBasicMaterial ref={ref} color={first} toneMapped={false} {...props} />
}

// cars already loaded and prepared: these show straight away
const seen = new Set()

/**
 * One car on the row; slides to its slot. The centre one sits on the turntable, turns slowly,
 * and can be spun by dragging (spin.delta is added by the page's pointer handlers).
 */
function Slot({ car, offset, enterFrom, spin, wait, onReady }) {
  const ref = useRef()
  // start loading only if the player stays on this car for a moment, and the side cars after the centre one
  const [load, setLoad] = useState(seen.has(car.id))
  useEffect(() => {
    if (load || wait) return
    const t = setTimeout(() => setLoad(true), 180)
    return () => clearTimeout(t)
  }, [load, wait])
  const ready = () => {
    seen.add(car.id)
    onReady(car.id)
  }
  const first = useRef(true)
  const { spacing, side } = useRowLayout()

  useFrame((_, dt) => {
    const g = ref.current
    if (first.current) {
      g.position.x = enterFrom * spacing * 2
      g.scale.setScalar(side * 0.6)
      first.current = false
    }
    const k = 1 - Math.pow(0.001, dt)
    const centre = offset === 0
    g.position.x += (offset * spacing - g.position.x) * k
    g.position.y += ((centre ? PEDESTAL_H : 0) - g.position.y) * k
    g.position.z += ((centre ? 0.6 : -2.2) - g.position.z) * k
    g.scale.setScalar(g.scale.x + ((centre ? HERO : side) - g.scale.x) * k)
    if (centre) {
      // drag spins it; when let go it keeps a little momentum, then the slow turn takes over
      g.rotation.y += spin.delta
      spin.delta = 0
      if (!spin.dragging) {
        g.rotation.y += spin.vel + dt * 0.3
        spin.vel *= Math.pow(0.05, dt)
      }
    } else {
      // side cars face the viewer (nose toward the camera); `flip` turns models built the other way
      const target = -Math.PI / 2 + (car.flip ? Math.PI : 0)
      g.rotation.y += Math.atan2(Math.sin(target - g.rotation.y), Math.cos(target - g.rotation.y)) * k
    }
  })

  return (
    <group ref={ref}>
      <Suspense fallback={null}>
        {load && <CarModel onReady={ready} url={car.model} paint={car.paint} hide={car.hide} body={car.body} color={getCarColor(car.id)} number={getCarNumber(car.id)} numberAt={car.flip ? 0.12 : -0.12} />}
      </Suspense>
    </group>
  )
}

// turntable under the centre car: dark metal with a quiet coloured rim, so the car stays the brightest thing
function Pedestal({ color }) {
  const top = useRef()
  // the disc lies flat (rotated on X), so spinning it around its own Z turns it like a turntable
  useFrame((_, dt) => (top.current.rotation.z += dt * 0.3))
  return (
    <group position={[0, 0, 0.6]} scale={[1.3, 1, 1.3]}>
      <mesh position-y={PEDESTAL_H / 2} receiveShadow castShadow>
        <cylinderGeometry args={[3.3, 3.45, PEDESTAL_H, 96]} />
        <meshStandardMaterial color="#141019" metalness={0.8} roughness={0.22} />
      </mesh>
      <mesh ref={top} position-y={PEDESTAL_H + 0.002} rotation-x={-Math.PI / 2} receiveShadow>
        <ringGeometry args={[0.2, 3.25, 96, 1]} />
        <meshStandardMaterial color="#1b1424" metalness={0.85} roughness={0.28} />
      </mesh>
      {/* two neon rims: one on the top edge, one at the foot */}
      <mesh position-y={PEDESTAL_H - 0.03} rotation-x={Math.PI / 2}>
        <torusGeometry args={[3.38, 0.022, 8, 128]} />
        <GlowMaterial color={color} strength={0.17} />
      </mesh>
      <mesh position-y={0.03} rotation-x={Math.PI / 2}>
        <torusGeometry args={[3.47, 0.016, 8, 128]} />
        <GlowMaterial color={color} strength={0.07} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={0.006}>
        <ringGeometry args={[3.5, 5.2, 96]} />
        <GlowMaterial color={color} strength={0.3} transparent opacity={0.1} depthWrite={false} />
      </mesh>
    </group>
  )
}

// studio ceiling: a big glowing light frame over the car (it shows up in the paint and the floor)
function CeilingFrame() {
  const bars = [
    [0, -2.8, 9, 0.18],
    [0, 4, 9, 0.18],
    [-4.5, 0.6, 0.18, 7],
    [4.5, 0.6, 0.18, 7],
  ]
  return (
    <group position-y={6.4}>
      {bars.map(([x, z, w, d], i) => (
        <mesh key={i} position={[x, 0, z]}>
          <boxGeometry args={[w, 0.08, d]} />
          <meshBasicMaterial color="#fff6ea" toneMapped={false} />
        </mesh>
      ))}
    </group>
  )
}

// polished showroom floor that mirrors the car and the lights, fading into the dark
function Floor() {
  // round fade so the floor has no hard edge against the page
  const alpha = useMemo(() => {
    const a = document.createElement('canvas')
    a.width = a.height = 256
    const ctx = a.getContext('2d')
    const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128)
    g.addColorStop(0, '#fff')
    g.addColorStop(0.45, '#fff')
    g.addColorStop(1, '#000')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 256, 256)
    return new THREE.CanvasTexture(a)
  }, [])
  return (
    <mesh rotation-x={-Math.PI / 2} position-y={-0.001} receiveShadow>
      <planeGeometry args={[44, 44]} />
      <MeshReflectorMaterial
        transparent
        alphaMap={alpha}
        depthWrite={false}
        blur={[400, 120]}
        resolution={512}
        multisamples={0}
        mixBlur={1}
        mixStrength={22}
        mixContrast={1}
        roughness={0.9}
        depthScale={1.1}
        minDepthThreshold={0.35}
        maxDepthThreshold={1.3}
        color="#120c18"
        metalness={0.6}
        mirror={0.6}
      />
    </mesh>
  )
}

// frame the hero car big in the part of the stage above the spec card (`inset` px are covered by it),
// and keep all three cars in view on narrow screens
function FitCamera({ inset }) {
  const { camera, size } = useThree()
  const key = useRef('')
  useFrame(() => {
    const w = size.width
    const h = Math.max(1, size.height - inset)
    const k = `${w}x${size.height}-${inset}`
    if (key.current === k && camera.aspect === w / h) return
    key.current = k
    const fit = Math.max(1, 1.85 / (w / h))
    camera.position.set(0, 2.3 * fit, 9.4 * fit)
    camera.lookAt(0, 1.05, 0.4)
    // render the scene as if the view were only the uncovered top part, extended down under the card
    camera.aspect = w / h
    camera.setViewOffset(w, h, 0, 0, w, size.height)
    camera.updateProjectionMatrix()
  })
  return null
}

/** The whole 3D showroom: cars on the row, turntable, studio lights, mirror floor */
export default function Showroom({ visible, dir, glow, spin, inset = 0, readyIds, onReady }) {
  return (
    <>
      <FitCamera inset={inset} />
      {/* neutral photo-studio light: true paint colours, soft shadows, no coloured tint */}
      <hemisphereLight args={['#f4f1ec', '#2a2730', 0.55]} />
      <directionalLight position={[3, 10, 6]} intensity={2.2} color="#fffaf2" castShadow shadow-mapSize={[1024, 1024]} shadow-bias={-0.0004} />
      <spotLight position={[0, 9, 2]} angle={0.5} penumbra={1} intensity={60} color="#ffffff" />
      <directionalLight position={[-6, 3, -4]} intensity={0.6} color="#dfe6ff" />

      {visible.map(({ car, offset }) => (
        <Slot key={car.id} car={car} offset={offset} enterFrom={dir} spin={spin} wait={offset !== 0 && !readyIds.has(visible[0].car.id)} onReady={onReady} />
      ))}

      <Pedestal color={glow} />
      <CeilingFrame />
      <Floor />

      <Suspense fallback={null}>
        {/* white studio softboxes reflected in the paint: a big one overhead, strips at the sides and front */}
        <Environment resolution={256} frames={1}>
          <Lightformer form="rect" intensity={3} color="#ffffff" position={[0, 6, 0]} rotation-x={Math.PI / 2} scale={[10, 7, 1]} />
          <Lightformer form="rect" intensity={1.5} color="#fff6ea" position={[0, 2, 8]} scale={[12, 2, 1]} />
          <Lightformer form="rect" intensity={1.2} color="#ffffff" position={[-8, 1.5, 0]} rotation-y={Math.PI / 2} scale={[14, 1.2, 1]} />
          <Lightformer form="rect" intensity={1.2} color="#ffffff" position={[8, 1.5, 0]} rotation-y={-Math.PI / 2} scale={[14, 1.2, 1]} />
          <Lightformer form="ring" intensity={0.6} color="#ffffff" position={[0, 3, -9]} scale={6} />
        </Environment>
      </Suspense>
      <ContactShadows resolution={256} position={[0, 0.002, 0]} opacity={0.75} scale={30} blur={2.4} far={3} />
    </>
  )
}
