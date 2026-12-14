import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import { bakeParts, meshesUnder } from '../shared/kit'
import { WHEEL } from './layout'

const CYAN = [0.6, 2.4, 3.2]

// stepped grandstands: x, z, and the way they face (0 = toward +z)
const STANDS = [
  // far left, looking over the loop
  { x: -104, z: -148, rot: Math.PI / 2 },
  { x: -104, z: -122, rot: Math.PI / 2 },
  // beside the near straight
  { x: -36, z: 169, rot: 0 },
  { x: -10, z: 169, rot: 0 },
  { x: 16, z: 169, rot: 0 },
]
const STEPS = 5
const STAND_W = 23

function Stand({ x, z, rot }) {
  return (
    <group position={[x, 0, z]} rotation-y={rot}>
      {Array.from({ length: STEPS }, (_, i) => (
        <mesh key={i} position={[0, (i + 1) * 0.8, 3.6 - i * 1.9]} castShadow receiveShadow>
          <boxGeometry args={[STAND_W, (i + 1) * 1.6, 1.9]} />
          <meshStandardMaterial color="#f4fafc" emissive="#8fc9da" emissiveIntensity={0.5} roughness={0.5} />
        </mesh>
      ))}
      {[-1, 1].map((k) => (
        <mesh key={k} position={[(k * (STAND_W + 0.6)) / 2, 4.6, -0.2]} castShadow>
          <boxGeometry args={[0.5, 9.2, 10]} />
          <meshStandardMaterial color="#dfeef4" emissive="#1d6f8a" emissiveIntensity={0.4} />
        </mesh>
      ))}
      {/* back wall with a light strip along the top */}
      <mesh position={[0, 5.6, -5.4]} castShadow>
        <boxGeometry args={[STAND_W + 1.1, 11.2, 0.6]} />
        <meshStandardMaterial color="#cfe2ea" emissive="#13607a" emissiveIntensity={0.4} />
      </mesh>
      <mesh position={[0, 11.4, -5.3]}>
        <boxGeometry args={[STAND_W + 1.1, 0.35, 0.5]} />
        <meshBasicMaterial color={CYAN} toneMapped={false} />
      </mesh>
    </group>
  )
}

// white pit building: three open-topped garages of different heights, blue-lit ends
function PitBuilding() {
  const parts = [
    { z: -30, l: 26, h: 9, w: 13 },
    { z: 4, l: 40.4, h: 6.5, w: 11 },
    { z: 39, l: 28, h: 11, w: 15 },
  ]
  const wall = <meshStandardMaterial color="#c3cdd2" emissive="#7fb4c4" emissiveIntensity={0.3} roughness={0.45} />
  return (
    <group position={[81, 0, 22]}>
      {parts.map((p, i) => (
        <group key={i} position-z={p.z}>
          <mesh position-y={p.h * 0.35} castShadow receiveShadow>
            <boxGeometry args={[p.w, p.h * 0.7, p.l]} />
            {wall}
          </mesh>
          {[-1, 1].map((k) => (
            <mesh key={k} position={[(k * (p.w - 0.6)) / 2, p.h / 2, 0]} castShadow>
              <boxGeometry args={[0.6, p.h, p.l]} />
              {wall}
            </mesh>
          ))}
          {[-1, 1].map((k) => (
            <mesh key={k} position={[0, p.h / 2, (k * p.l) / 2]} castShadow>
              <boxGeometry args={[p.w + 0.2, p.h + 0.1, 0.7]} />
              <meshStandardMaterial color="#58cfee" emissive="#0fa3cf" emissiveIntensity={0.75} />
            </mesh>
          ))}
        </group>
      ))}
      {/* dark garage doors facing the parked cars */}
      {[-14, -4, 6, 16].map((z) => (
        <mesh key={z} position={[5.55, 2, z]}>
          <boxGeometry args={[0.1, 3.8, 7.4]} />
          <meshStandardMaterial color="#14181e" roughness={0.3} />
        </mesh>
      ))}
    </group>
  )
}

/*
 * The giant wheel inside the spiral, swaying slowly on a lit plinth.
 * "SUPER CAR WHEEL" by NEYCER, CC BY 4.0 (https://sketchfab.com/3d-models/super-car-wheel-4205299ab45a4a2e8b9cf65cb74bf66a);
 * textures made smaller.
 */
const WHEEL_SIZE = 58
function GiantWheel() {
  const { scene } = useGLTF('/models/mini/wheel.glb')
  const turn = useRef()
  const parts = useMemo(() => {
    const list = bakeParts(meshesUnder(scene), scene)
    const box = new THREE.Box3()
    list.forEach((p) => box.union(p.geometry.boundingBox ?? (p.geometry.computeBoundingBox(), p.geometry.boundingBox)))
    const size = box.getSize(new THREE.Vector3())
    const mid = box.getCenter(new THREE.Vector3())
    const k = WHEEL_SIZE / Math.max(size.x, size.y, size.z)
    list.forEach((p) => {
      p.geometry.translate(-mid.x, -mid.y, -mid.z).scale(k, k, k)
      p.geometry.rotateY(-Math.PI / 2) // spokes toward the front of the table
    })
    return list
  }, [scene])
  // sways slowly from side to side, so its spokes always face the front of the table
  useFrame(({ clock }) => {
    turn.current.rotation.y = -0.45 + Math.sin(clock.elapsedTime * 0.35) * 0.45
  })
  return (
    <group position={[WHEEL.x, 0, WHEEL.z]}>
      <mesh position-y={1.5} castShadow receiveShadow>
        <cylinderGeometry args={[22, 24, 3, 64]} />
        <meshStandardMaterial color="#15181e" roughness={0.3} metalness={0.4} />
      </mesh>
      {[[24.1, 0.5, CYAN], [22, 3.05, CYAN]].map(([r, y, c]) => (
        <mesh key={r} position-y={y} rotation-x={Math.PI / 2}>
          <torusGeometry args={[r, 0.3, 8, 96]} />
          <meshBasicMaterial color={c} toneMapped={false} />
        </mesh>
      ))}
      <group ref={turn} userData={{ moves: true }}>
        {/* cradle that holds the tyre */}
        {[-1, 1].map((k) => (
          <mesh key={k} position={[k * 11, 4.6, 0]} rotation-z={k * 0.5} castShadow>
            <boxGeometry args={[9, 3.4, 15]} />
            <meshStandardMaterial color="#1a1e25" roughness={0.35} />
          </mesh>
        ))}
        <group position-y={3.4 + WHEEL_SIZE / 2}>
          {parts.map((p, i) => (
            <mesh key={i} geometry={p.geometry} material={p.material} castShadow />
          ))}
        </group>
      </group>
    </group>
  )
}

// neon poles between the roads
function Extras() {
  return (
    <>
      {[[-68, 20], [70, -48]].map(([x, z], i) => (
        <group key={i} position={[x, 0, z]}>
          <mesh position-y={0.5}>
            <cylinderGeometry args={[1.6, 1.9, 1, 16]} />
            <meshStandardMaterial color="#14171c" />
          </mesh>
          <mesh position-y={15}>
            <cylinderGeometry args={[0.45, 0.45, 28, 10]} />
            <meshBasicMaterial color={[0.7, 2.6, 3.3]} toneMapped={false} />
          </mesh>
        </group>
      ))}
    </>
  )
}

export default function Scenery() {
  return (
    <>
      {STANDS.map((s, i) => (
        <Stand key={i} {...s} />
      ))}
      <PitBuilding />
      <GiantWheel />
      <Extras />
    </>
  )
}
