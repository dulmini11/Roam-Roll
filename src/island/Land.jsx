import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { seededRandom } from '../world/track'
import { coastline, PONDS } from './layout'

export const WATER_Y = -6

// flat shape on the ground; points are [x, z]
export function shapeFrom(points) {
  const s = new THREE.Shape()
  points.forEach(([x, z], i) => (i ? s.lineTo(x, -z) : s.moveTo(x, -z)))
  s.closePath()
  return s
}

// mottled grass like the picture: soft dark and light blotches
function grassTexture() {
  const c = document.createElement('canvas')
  c.width = c.height = 512
  const ctx = c.getContext('2d')
  ctx.fillStyle = '#6faa45'
  ctx.fillRect(0, 0, 512, 512)
  const rand = seededRandom(21)
  const tones = ['#5f9a3c', '#7db851', '#679f40', '#86bf58', '#58903a']
  ctx.globalAlpha = 0.35
  for (let i = 0; i < 260; i++) {
    const x = rand() * 512
    const y = rand() * 512
    const r = 14 + rand() * 46
    const ry = r * (0.6 + rand() * 0.6)
    const rot = rand() * 3
    ctx.fillStyle = tones[i % tones.length]
    // draw wrapped copies so the texture tiles without seams
    for (const [dx, dy] of [[0, 0], [512, 0], [-512, 0], [0, 512], [0, -512]]) {
      ctx.beginPath()
      ctx.ellipse(x + dx, y + dy, r, ry, rot, 0, Math.PI * 2)
      ctx.fill()
    }
  }
  const tex = new THREE.CanvasTexture(c)
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(1 / 60, 1 / 60)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

// grassy top with sandy cliffs dropping into the sea
function IslandBody() {
  const { geometry, materials } = useMemo(() => {
    const depth = 6
    const bevel = 4
    const g = new THREE.ExtrudeGeometry(shapeFrom(coastline()), {
      depth,
      bevelEnabled: true,
      bevelThickness: bevel,
      bevelSize: 10,
      bevelSegments: 4,
      curveSegments: 1,
    })
    g.rotateX(-Math.PI / 2)
    g.translate(0, -(depth + bevel), 0) // top of the island at y = 0
    g.computeVertexNormals()
    return {
      geometry: g,
      materials: [
        new THREE.MeshStandardMaterial({ map: grassTexture(), roughness: 1 }),
        new THREE.MeshStandardMaterial({ color: '#e7c896', roughness: 1, flatShading: true }),
      ],
    }
  }, [])
  return <mesh geometry={geometry} material={materials} receiveShadow />
}

function Ponds() {
  return PONDS.map((l, i) => (
    <group key={i} position={[l.x, 0, l.z]}>
      <mesh rotation-x={-Math.PI / 2} position-y={0.05} scale={[l.rx + 2.5, l.rz + 2.5, 1]} receiveShadow>
        <circleGeometry args={[1, 40]} />
        <meshStandardMaterial color="#e3cf9c" roughness={1} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={0.1} scale={[l.rx, l.rz, 1]} receiveShadow>
        <circleGeometry args={[1, 40]} />
        <meshStandardMaterial color="#5fc4c0" roughness={0.15} metalness={0.1} />
      </mesh>
    </group>
  ))
}

function Sea() {
  const foam = useRef()
  const { shallow, foamGeo } = useMemo(() => {
    const shallow = new THREE.ShapeGeometry(shapeFrom(coastline(45)), 1)
    shallow.rotateX(-Math.PI / 2)
    const ring = shapeFrom(coastline(15))
    ring.holes.push(shapeFrom(coastline(10).reverse()))
    const foamGeo = new THREE.ShapeGeometry(ring, 1)
    foamGeo.rotateX(-Math.PI / 2)
    return { shallow, foamGeo }
  }, [])

  useFrame(({ clock }) => {
    foam.current.material.opacity = 0.45 + Math.sin(clock.elapsedTime * 1.4) * 0.2
  })

  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} position-y={WATER_Y} receiveShadow>
        <planeGeometry args={[6000, 6000]} />
        <meshStandardMaterial color="#38b3e6" roughness={0.35} metalness={0.05} />
      </mesh>
      <mesh geometry={shallow} position-y={WATER_Y + 0.05}>
        <meshStandardMaterial color="#6ad4ef" transparent opacity={0.7} roughness={0.3} />
      </mesh>
      <mesh ref={foam} geometry={foamGeo} position-y={WATER_Y + 0.1}>
        <meshBasicMaterial color="#ffffff" transparent opacity={0.5} />
      </mesh>
    </group>
  )
}

export default function Land() {
  return (
    <group>
      <Sea />
      <IslandBody />
      <Ponds />
    </group>
  )
}
