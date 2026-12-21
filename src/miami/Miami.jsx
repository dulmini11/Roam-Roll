import { Suspense, useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { useGLTF, useTexture } from '@react-three/drei'
import StaticShadows from '../shared/StaticShadows'
import { GlbClouds } from '../shared/Clouds3D'
import { groundMaterial } from '../shared/groundTexture'
import { track, ROAD_WIDTH, CLEARED } from './layout'
import Pending from '../shared/Pending'

/*
 * City model: "asphalt 7 miami" by amogusstrikesback2 on Sketchfab, CC BY 4.0
 * https://sketchfab.com/3d-models/asphalt-7-miami-9d445af719fb4817a5ed36b410f558e4
 * Changed for this game: merged and compressed, editor helpers removed, roofs and missing ground added.
 */
const CITY = '/models/miami/city.glb'
const SKY = '#a8d4ee'
const NO_SHADOW = /^(ocean|road|lines|cross|hatched|grass|dirt|land|arrows)/

// Takes away the parts of a mesh that stand on the race road, within the CLEARED stretches of the lap
function clearRoad(mesh) {
  const length = track.getLength()
  const road = CLEARED.flatMap(([a, b]) => Array.from({ length: (b - a) / 2 + 1 }, (_, i) => track.getPointAt((a + i * 2) / length)))
  const { index, attributes } = mesh.geometry
  const v = new THREE.Vector3()
  const kept = []
  for (let t = 0; t < index.count; t += 3) {
    const c = new THREE.Vector3()
    for (let k = 0; k < 3; k++) c.add(v.fromBufferAttribute(attributes.position, index.getX(t + k)).applyMatrix4(mesh.matrixWorld))
    c.divideScalar(3)
    const onRoad = c.y < 5 && road.some((p) => (p.x - c.x) ** 2 + (p.z - c.z) ** 2 < 12.5 ** 2)
    if (!onRoad) kept.push(index.getX(t), index.getX(t + 1), index.getX(t + 2))
  }
  mesh.geometry.setIndex(kept)
}

function City() {
  const { scene, materials } = useGLTF(CITY)
  const paving = useTexture('/models/town/pavement.jpg')
  const sea = useRef(null)
  useLayoutEffect(() => {
    scene.traverse((o) => {
      if (!o.isMesh) return
      o.castShadow = !NO_SHADOW.test(o.name)
      o.receiveShadow = !/^(ocean|arrows)/.test(o.name)
      if (o.material.map) o.material.map.anisotropy = 8
      o.matrixAutoUpdate = false
      o.updateMatrix()
    })
    if (!scene.userData.cleared) {
      scene.userData.cleared = true
      scene.updateMatrixWorld(true)
      for (const name of ['plants_1_2', 'signs_1_2', 'construct_2_2', 'arrows_0_0']) clearRoad(scene.getObjectByName(name))
    }
    // the city model has no ground inside its blocks; `land` fills it with paving
    const land = scene.getObjectByName('land')
    land.material = groundMaterial(paving, { size: 7 })
    land.material.color.setRGB(1.5, 1.5, 1.5)
    // turn arrows glow a little, like lit signs
    const a = materials.arrows
    a.emissive = new THREE.Color('#ffffff')
    a.emissiveMap = a.map
    a.emissiveIntensity = 0.8
    a.depthWrite = false
    // flags: show the lettering the right way round from behind too (each picture sits in its own cell)
    materials.flag.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <map_fragment>',
        `vec2 flagUv = vMapUv;
        if (!gl_FrontFacing) {
          float w = 320.0 / 1152.0;
          flagUv.x = flagUv.x < 2.0 * w ? (2.0 * floor(flagUv.x / w) + 1.0) * w - flagUv.x : 1.0 + 2.0 * w - flagUv.x;
        }
        diffuseColor *= texture2D(map, flagUv);`
      )
    }
    materials.flag.needsUpdate = true
    const o = materials.ocean
    o.roughness = 0.35
    o.color.set('#8fc6d8')
    sea.current = o.map
  }, [scene, materials, paving])
  // slow swell
  useFrame((_, dt) => {
    if (sea.current) sea.current.offset.y = (sea.current.offset.y + dt * 0.012) % 1
  })
  return <primitive object={scene} />
}

function banner() {
  const c = document.createElement('canvas')
  c.width = 1024
  c.height = 96
  const g = c.getContext('2d')
  g.fillStyle = '#15131c'
  g.fillRect(0, 0, 1024, 96)
  for (let x = 0; x < 6; x++)
    for (let y = 0; y < 4; y++) {
      g.fillStyle = (x + y) % 2 ? '#15131c' : '#ffffff'
      g.fillRect(x * 24, y * 24, 24, 24)
      g.fillRect(1024 - 144 + x * 24, y * 24, 24, 24)
    }
  g.fillStyle = '#ffffff'
  g.font = '900 58px Unbounded, Arial, sans-serif'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillText('ROAM & ROLL', 512, 50)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

function checker() {
  const c = document.createElement('canvas')
  c.width = 26
  c.height = 3
  const g = c.getContext('2d')
  for (let x = 0; x < 26; x++)
    for (let y = 0; y < 3; y++) {
      g.fillStyle = (x + y) % 2 ? '#222' : '#fff'
      g.fillRect(x, y, 1, 1)
    }
  const t = new THREE.CanvasTexture(c)
  t.magFilter = THREE.NearestFilter
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

// chequered line and a gantry over the first metres of the lap
function StartLine() {
  const [sign, line] = useMemo(() => [banner(), checker()], [])
  const { p, angle } = useMemo(() => {
    const p = track.getPointAt(0)
    const t = track.getTangentAt(0)
    return { p, angle: Math.atan2(-t.x, -t.z) } // cars drive towards -Z of this group
  }, [])
  const w = ROAD_WIDTH + 3
  return (
    <group position={[p.x, p.y, p.z]} rotation-y={angle}>
      <mesh rotation-x={-Math.PI / 2} position-y={0.06} receiveShadow>
        <planeGeometry args={[ROAD_WIDTH - 1, 3]} />
        <meshStandardMaterial map={line} polygonOffset polygonOffsetFactor={-4} polygonOffsetUnits={-4} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[(s * w) / 2, 5, 0]} castShadow>
          <boxGeometry args={[0.8, 10, 0.8]} />
          <meshStandardMaterial color="#2a2733" metalness={0.4} roughness={0.5} />
        </mesh>
      ))}
      <mesh position={[0, 9.4, 0]} castShadow>
        <boxGeometry args={[w + 0.8, 2.8, 0.9]} />
        <meshStandardMaterial color="#15131c" roughness={0.6} />
      </mesh>
      {[0, Math.PI].map((r) => (
        <mesh key={r} position={[0, 9.4, r ? -0.47 : 0.47]} rotation-y={r}>
          <planeGeometry args={[w + 0.6, 2.7]} />
          <meshStandardMaterial map={sign} roughness={0.6} />
        </mesh>
      ))}
    </group>
  )
}

/** Location 06: a sunny seaside city with photo-real buildings and a 6 km lap over two bridges */
export default function Miami() {
  return (
    <>
      <color attach="background" args={[SKY]} />
      <fog attach="fog" args={[SKY, 500, 2600]} />
      <hemisphereLight args={['#eaf4ff', '#b8a88c', 1.35]} />
      <directionalLight
        position={[700, 1100, 900]}
        intensity={2.6}
        color="#fff0d8"
        castShadow
        shadow-mapSize={[4096, 4096]}
        shadow-bias={-0.0006}
        shadow-normalBias={0.6}
        shadow-camera-left={-1300}
        shadow-camera-right={1300}
        shadow-camera-top={1400}
        shadow-camera-bottom={-1400}
        shadow-camera-near={100}
        shadow-camera-far={3600}
      />
      <StaticShadows />
      {/* open sea right out to the horizon, just under the model's own water */}
      <mesh rotation-x={-Math.PI / 2} position={[0, -8, 0]}>
        <planeGeometry args={[12000, 12000]} />
        <meshStandardMaterial color="#6fb2c9" roughness={0.4} />
      </mesh>
      <City />
      <StartLine />
      <Suspense fallback={<Pending />}>
        <GlbClouds count={18} radius={1300} height={420} />
      </Suspense>
    </>
  )
}
