import { Suspense, useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { ContactShadows, Environment, Lightformer } from '@react-three/drei'
import * as THREE from 'three'
import CarModel from '../shared/CarModel'

const PEDESTAL_H = 0.28

// row layout: wide screens spread the cars out, phones pack them closer so all three fit
function useRowLayout() {
  const aspect = useThree((s) => s.size.width / s.size.height)
  return aspect < 1.3 ? { spacing: 4.2, side: 0.5 } : { spacing: 6.4, side: 0.6 }
}

// smooth colour change toward `color`
function useLerpColor(color) {
  const c = useMemo(() => new THREE.Color(color), []) // eslint-disable-line react-hooks/exhaustive-deps
  const target = useMemo(() => new THREE.Color(color), [color])
  useFrame((_, dt) => c.lerp(target, 1 - Math.pow(0.02, dt)))
  return c
}

/** One car on the row; slides to its slot, the centre one sits on the turntable and turns */
function Slot({ car, offset, enterFrom }) {
  const ref = useRef()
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
    g.position.z += ((centre ? 0.6 : -1.6) - g.position.z) * k
    g.scale.setScalar(g.scale.x + ((centre ? 1 : side) - g.scale.x) * k)
    if (centre) g.rotation.y += dt * 0.35
    else {
      const target = -offset * 0.6 + Math.PI * 0.25
      g.rotation.y += Math.atan2(Math.sin(target - g.rotation.y), Math.cos(target - g.rotation.y)) * k
    }
  })

  return (
    <group ref={ref}>
      <Suspense fallback={null}>
        <CarModel url={car.model} paint={car.paint} hide={car.hide} />
      </Suspense>
    </group>
  )
}

// turntable under the centre car with a glowing rim in the car's colour
function Pedestal({ color }) {
  const top = useRef()
  const glow = useLerpColor(color)
  // the disc lies flat (rotated on X), so spinning it around its own Z turns it like a turntable
  useFrame((_, dt) => (top.current.rotation.z += dt * 0.35))
  return (
    <group position={[0, 0, 0.6]}>
      <mesh position-y={PEDESTAL_H / 2} receiveShadow castShadow>
        <cylinderGeometry args={[3.3, 3.45, PEDESTAL_H, 96]} />
        <meshStandardMaterial color="#17111f" metalness={0.7} roughness={0.25} />
      </mesh>
      <mesh ref={top} position-y={PEDESTAL_H + 0.002} rotation-x={-Math.PI / 2} receiveShadow>
        <ringGeometry args={[0.2, 3.25, 96, 1]} />
        <meshStandardMaterial color="#1d1527" metalness={0.8} roughness={0.3} />
      </mesh>
      <mesh position-y={PEDESTAL_H - 0.04} rotation-x={Math.PI / 2}>
        <torusGeometry args={[3.38, 0.035, 8, 128]} />
        <meshBasicMaterial color={glow} toneMapped={false} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={0.004}>
        <ringGeometry args={[3.5, 4.4, 96]} />
        <meshBasicMaterial color={glow} transparent opacity={0.12} toneMapped={false} />
      </mesh>
    </group>
  )
}

// soft cones of light from the ceiling onto the centre car
function LightBeams({ color }) {
  const glow = useLerpColor(color)
  const beams = [
    { x: 0, rot: 0, op: 0.07, tint: '#ffffff' },
    { x: -2.6, rot: -0.28, op: 0.05, tint: null },
    { x: 2.6, rot: 0.28, op: 0.05, tint: null },
  ]
  return beams.map((b, i) => (
    <mesh key={i} position={[b.x, 6, 0.6]} rotation-z={b.rot}>
      <coneGeometry args={[2.6, 12, 48, 1, true]} />
      <meshBasicMaterial
        color={b.tint ?? glow}
        transparent
        opacity={b.op}
        depthWrite={false}
        side={THREE.DoubleSide}
        blending={THREE.AdditiveBlending}
        toneMapped={false}
      />
    </mesh>
  ))
}

// dark glossy floor with a faint grid that fades out at the edges
function Floor() {
  const { map, alpha } = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = c.height = 128
    const ctx = c.getContext('2d')
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, 128, 128)
    ctx.fillStyle = '#d9d0e4'
    ctx.fillRect(0, 0, 128, 2)
    ctx.fillRect(0, 0, 2, 128)
    const map = new THREE.CanvasTexture(c)
    map.wrapS = map.wrapT = THREE.RepeatWrapping
    map.repeat.set(24, 24)
    map.colorSpace = THREE.SRGBColorSpace

    const a = document.createElement('canvas')
    a.width = a.height = 256
    const actx = a.getContext('2d')
    const g = actx.createRadialGradient(128, 128, 10, 128, 128, 128)
    g.addColorStop(0, '#fff')
    g.addColorStop(0.55, '#888')
    g.addColorStop(1, '#000')
    actx.fillStyle = g
    actx.fillRect(0, 0, 256, 256)
    return { map, alpha: new THREE.CanvasTexture(a) }
  }, [])
  return (
    <mesh rotation-x={-Math.PI / 2} position-y={-0.001} receiveShadow>
      <planeGeometry args={[60, 60]} />
      <meshStandardMaterial color="#120c18" map={map} alphaMap={alpha} transparent metalness={0.4} roughness={0.5} />
    </mesh>
  )
}

// neon light bars on the back wall
function WallLights({ color }) {
  const glow = useLerpColor(color)
  return (
    <group position={[0, 0, -9]}>
      {[-1, 1].map((s) => (
        <group key={s}>
          <mesh position={[s * 9, 3.2, 0]}>
            <boxGeometry args={[7, 0.08, 0.08]} />
            <meshBasicMaterial color={glow} toneMapped={false} />
          </mesh>
          <mesh position={[s * 9, 2.6, 0]}>
            <boxGeometry args={[5, 0.05, 0.05]} />
            <meshBasicMaterial color="#ffffff" toneMapped={false} />
          </mesh>
          <mesh position={[s * 13, 1.6, 0]}>
            <boxGeometry args={[0.08, 3.2, 0.08]} />
            <meshBasicMaterial color={glow} toneMapped={false} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

// slow floating dust in the light
function Dust({ count = 160 }) {
  const ref = useRef()
  const positions = useMemo(() => {
    const p = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) {
      p[i * 3] = (Math.random() - 0.5) * 16
      p[i * 3 + 1] = Math.random() * 7
      p[i * 3 + 2] = (Math.random() - 0.5) * 10
    }
    return p
  }, [count])
  useFrame((_, dt) => {
    const a = ref.current.geometry.attributes.position
    for (let i = 0; i < count; i++) {
      let y = a.getY(i) + dt * 0.15
      if (y > 7) y = 0
      a.setY(i, y)
    }
    a.needsUpdate = true
  })
  return (
    <points ref={ref}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial size={0.04} color="#ffffff" transparent opacity={0.5} depthWrite={false} />
    </points>
  )
}

// keep all three cars in view on narrow screens
function FitCamera() {
  const { camera, size } = useThree()
  useEffect(() => {
    const aspect = size.width / size.height
    const k = aspect < 1.3 ? Math.max(1, 1.35 / aspect) : Math.max(1, 1.9 / aspect)
    camera.position.set(0, 3.4 * k, 13 * k)
    camera.lookAt(0, 1, 0)
  }, [camera, size.width, size.height])
  return null
}

/** The whole 3D showroom: cars on the row, turntable, lights, floor */
export default function Showroom({ visible, dir, glow }) {
  return (
    <>
      <FitCamera />
      <ambientLight intensity={0.22} />
      <spotLight position={[0, 10, 4]} angle={0.4} penumbra={1} intensity={150} castShadow />
      <pointLight position={[-7, 1.5, 2]} color="#ff2e4d" intensity={50} />
      <pointLight position={[7, 1.5, 2]} color="#8b5cf6" intensity={50} />

      {visible.map(({ car, offset }) => (
        <Slot key={car.id} car={car} offset={offset} enterFrom={dir} />
      ))}

      <Pedestal color={glow} />
      <LightBeams color={glow} />
      <WallLights color={glow} />
      <Floor />
      <Dust />

      <Suspense fallback={null}>
        <Environment resolution={256} frames={1}>
          <Lightformer form="rect" intensity={3} color="#ffffff" position={[0, 6, 0]} rotation-x={Math.PI / 2} scale={[10, 3, 1]} />
          <Lightformer form="rect" intensity={5} color="#ff2e4d" position={[-8, 1.5, 0]} rotation-y={Math.PI / 2} scale={[14, 1.2, 1]} />
          <Lightformer form="rect" intensity={5} color="#8b5cf6" position={[8, 1.5, 0]} rotation-y={-Math.PI / 2} scale={[14, 1.2, 1]} />
        </Environment>
      </Suspense>
      <ContactShadows position={[0, 0.001, 0]} opacity={0.7} scale={30} blur={2.4} far={3} />
    </>
  )
}
