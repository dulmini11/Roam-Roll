import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { seededRandom } from '../world/track'
import { GRANDSTANDS, PARKING, PARKING2, PIT, WHEEL, circuit } from './layout'
import InstancedParts from '../shared/InstancedParts'
import { useCars } from './models'

// Long white pit building with a dark window band and a control tower
function PitBuilding() {
  const w = PIT.x1 - PIT.x0
  const d = PIT.z1 - PIT.z0
  const cx = (PIT.x0 + PIT.x1) / 2
  const cz = (PIT.z0 + PIT.z1) / 2
  return (
    <group position={[cx, 0, cz]}>
      <mesh position-y={3.5} castShadow receiveShadow>
        <boxGeometry args={[w, 7, d]} />
        <meshStandardMaterial color="#f4f2ee" />
      </mesh>
      <mesh position={[0, 4.6, d / 2 + 0.05]}>
        <planeGeometry args={[w - 4, 1.8]} />
        <meshStandardMaterial color="#2c3a4f" roughness={0.2} metalness={0.3} />
      </mesh>
      <mesh position={[0, 7.3, 0]} castShadow>
        <boxGeometry args={[w + 2, 0.6, d + 3]} />
        <meshStandardMaterial color="#d8d4cc" />
      </mesh>
      {/* control tower */}
      <group position={[-w / 2 + 6, 0, 0]}>
        <mesh position-y={8} castShadow>
          <boxGeometry args={[8, 16, 8]} />
          <meshStandardMaterial color="#ffffff" />
        </mesh>
        <mesh position-y={17.5} castShadow>
          <boxGeometry args={[10, 3, 10]} />
          <meshStandardMaterial color="#2c3a4f" roughness={0.15} metalness={0.4} />
        </mesh>
        <mesh position-y={19.3}>
          <boxGeometry args={[11, 0.6, 11]} />
          <meshStandardMaterial color="#e2453f" />
        </mesh>
      </group>
    </group>
  )
}

// Stepped grandstand with coloured seat rows and a roof, facing the track to the north
function Grandstand({ x0, x1, z0, z1 }) {
  const w = x1 - x0
  const d = z1 - z0
  const tiers = 6
  const seatColors = ['#e2453f', '#3d7bd9', '#f2c14e', '#3d7bd9', '#e2453f', '#3d7bd9']
  return (
    <group position={[(x0 + x1) / 2, 0, z0]}>
      {Array.from({ length: tiers }, (_, i) => {
        const h = 1 + i * 1.3
        const depth = d / tiers
        return (
          <group key={i} position={[0, 0, depth * i + depth / 2]}>
            <mesh position-y={h / 2} castShadow receiveShadow>
              <boxGeometry args={[w, h, depth]} />
              <meshStandardMaterial color="#cfcac2" />
            </mesh>
            <mesh position={[0, h + 0.15, -depth * 0.15]}>
              <boxGeometry args={[w - 1, 0.3, depth * 0.5]} />
              <meshStandardMaterial color={seatColors[i]} />
            </mesh>
          </group>
        )
      })}
      {/* roof on posts */}
      <mesh position={[0, tiers * 1.3 + 5, d * 0.55]} rotation-x={0.08} castShadow>
        <boxGeometry args={[w + 2, 0.5, d * 0.9]} />
        <meshStandardMaterial color="#f4f2ee" />
      </mesh>
      {Array.from({ length: Math.floor(w / 14) + 1 }, (_, i) => (
        <mesh key={i} position={[-w / 2 + i * 14, (tiers * 1.3 + 5) / 2, d - 0.5]} castShadow>
          <boxGeometry args={[0.5, tiers * 1.3 + 5, 0.5]} />
          <meshStandardMaterial color="#8d8a85" />
        </mesh>
      ))}
    </group>
  )
}

// Asphalt car park with painted bays and rows of real-looking parked cars
function CarPark({ lot, rows, seed, fill = 0.65 }) {
  const cars = useCars()
  const lines = useRef()
  const { byKind, bays } = useMemo(() => {
    const rand = seededRandom(seed)
    const byKind = cars.family.map(() => [])
    const bays = []
    for (let row = 0; row < rows; row++) {
      const z = lot.z0 + 7 + row * 12.5
      for (let x = lot.x0 + 4; x < lot.x1 - 3; x += 3.4) {
        bays.push({ x: x - 1.7, z })
        if (rand() < fill) {
          byKind[Math.floor(rand() * cars.family.length)].push({ x, z, rot: rand() < 0.5 ? 0 : Math.PI })
        }
      }
    }
    return { byKind, bays }
  }, [cars, lot, rows, seed, fill])

  useLayoutEffect(() => {
    const d = new THREE.Object3D()
    bays.forEach((b, i) => {
      d.position.set(b.x, 0.09, b.z)
      d.rotation.set(-Math.PI / 2, 0, 0)
      d.updateMatrix()
      lines.current.setMatrixAt(i, d.matrix)
    })
    lines.current.instanceMatrix.needsUpdate = true
    lines.current.computeBoundingSphere()
  }, [bays])

  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} position={[(lot.x0 + lot.x1) / 2, 0.06, (lot.z0 + lot.z1) / 2]} receiveShadow>
        <planeGeometry args={[lot.x1 - lot.x0, lot.z1 - lot.z0]} />
        <meshStandardMaterial color="#3e3b46" roughness={0.95} />
      </mesh>
      <instancedMesh ref={lines} args={[undefined, undefined, bays.length]}>
        <planeGeometry args={[0.2, 5]} />
        <meshBasicMaterial color="#d9d9d9" />
      </instancedMesh>
      {cars.family.map((parts, k) => (
        <InstancedParts key={k} parts={parts} items={byKind[k]} castShadow={false} />
      ))}
    </group>
  )
}

// Sport cars lined up in the pit lane and on the starting grid
function SportCars() {
  const cars = useCars()
  const byKind = useMemo(() => {
    const out = cars.sport.map(() => [])
    // pit lane: parked nose-in toward the pit garages
    for (let i = 0; i < 9; i++) out[i % out.length].push({ x: PIT.x0 + 14 + i * 13, z: PIT.z1 + 2.8, rot: Math.PI / 2 })
    // starting grid behind the line, two by two
    for (let i = 0; i < 6; i++) {
      out[(i + 1) % out.length].push({ x: 52 - Math.floor(i / 2) * 11, z: -64 + (i % 2 ? 3 : -3), rot: Math.PI / 2 })
    }
    return out
  }, [cars])
  return cars.sport.map((parts, k) => <InstancedParts key={k} parts={parts} items={byKind[k]} castShadow={false} />)
}

// Slowly turning Ferris wheel; the cabins stay upright
function FerrisWheel() {
  const wheel = useRef()
  const cabins = useRef([])
  const count = 14
  const R = WHEEL.r

  useFrame((_, dt) => {
    wheel.current.rotation.z += dt * 0.06
    cabins.current.forEach((c) => c && (c.rotation.z = -wheel.current.rotation.z))
  })

  const colors = ['#e2453f', '#f2c14e', '#3d7bd9', '#4fae84', '#ff7fa8']
  return (
    <group position={[WHEEL.x, 0, WHEEL.z]} rotation-y={0.5}>
      {/* A-frame legs */}
      {[-2.2, 2.2].map((z) =>
        [-1, 1].map((s) => (
          <mesh key={`${z}${s}`} position={[s * 5, R / 2 + 1, z]} rotation-z={s * 0.28} castShadow>
            <boxGeometry args={[0.8, R + 3, 0.8]} />
            <meshStandardMaterial color="#e8e6e2" />
          </mesh>
        ))
      )}
      <group ref={wheel} position-y={R + 3}>
        {[-1.4, 1.4].map((z) => (
          <mesh key={z} position-z={z}>
            <torusGeometry args={[R, 0.35, 8, 64]} />
            <meshStandardMaterial color="#e2453f" />
          </mesh>
        ))}
        {Array.from({ length: count / 2 }, (_, i) => (
          <mesh key={i} rotation-z={(i / count) * Math.PI * 2}>
            <boxGeometry args={[R * 2, 0.2, 0.2]} />
            <meshStandardMaterial color="#f4f2ee" />
          </mesh>
        ))}
        {Array.from({ length: count }, (_, i) => {
          const a = (i / count) * Math.PI * 2
          return (
            <group key={i} position={[Math.cos(a) * R, Math.sin(a) * R, 0]}>
              <group ref={(el) => (cabins.current[i] = el)}>
                <mesh position-y={-1.4}>
                  <boxGeometry args={[2, 2, 2.4]} />
                  <meshStandardMaterial color={colors[i % colors.length]} />
                </mesh>
              </group>
            </group>
          )
        })}
        <mesh rotation-x={Math.PI / 2}>
          <cylinderGeometry args={[1, 1, 3.5, 12]} />
          <meshStandardMaterial color="#8d8a85" />
        </mesh>
      </group>
    </group>
  )
}

// Red-and-white striped towers dotted around the circuit, like in the picture
function Towers() {
  const spots = useMemo(() => {
    const out = []
    for (const u of [0.08, 0.22, 0.38, 0.55, 0.7, 0.86]) {
      const p = circuit.getPointAt(u)
      const t = circuit.getTangentAt(u)
      out.push([p.x - t.z * 24, p.z + t.x * 24])
    }
    return out
  }, [])
  const stripes = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 4
    c.height = 64
    const ctx = c.getContext('2d')
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = i % 2 ? '#ffffff' : '#e2453f'
      ctx.fillRect(0, i * 8, 4, 8)
    }
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    return t
  }, [])
  return spots.map(([x, z], i) => (
    <group key={i} position={[x, 0, z]}>
      <mesh position-y={9} castShadow>
        <cylinderGeometry args={[0.5, 0.9, 18, 8]} />
        <meshStandardMaterial map={stripes} />
      </mesh>
      <mesh position-y={18.4} castShadow>
        <boxGeometry args={[3, 0.8, 3]} />
        <meshStandardMaterial color="#f4f2ee" />
      </mesh>
    </group>
  ))
}

export default function Structures() {
  return (
    <group>
      <PitBuilding />
      {GRANDSTANDS.map((g, i) => (
        <Grandstand key={i} {...g} />
      ))}
      <CarPark lot={PARKING} rows={4} seed={17} />
      <CarPark lot={PARKING2} rows={2} seed={23} fill={0.5} />
      <SportCars />
      <FerrisWheel />
      <Towers />
    </group>
  )
}
