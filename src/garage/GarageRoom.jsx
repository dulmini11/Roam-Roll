import { Suspense, useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { ContactShadows, Environment, Lightformer, OrbitControls } from '@react-three/drei'
import { EffectComposer, Bloom, Vignette, Noise } from '@react-three/postprocessing'
import * as THREE from 'three'
import { Reflector } from 'three/examples/jsm/objects/Reflector.js'
import CarModel from '../shared/CarModel'
import StaticShadows from '../shared/StaticShadows'

/*
 * "My Garage": one car parked in a workshop — dark glass floor, panelled walls,
 * rows of strip lights in the ceiling (they show up as reflections in the paint).
 */

const ROOM = { w: 22, d: 16, h: 5.2 }
const TUBES_X = [-4.8, -1.6, 1.6, 4.8]

// canvas textures so the room needs no image files
function panelTexture() {
  const c = document.createElement('canvas')
  c.width = 256
  c.height = 512
  const ctx = c.getContext('2d')
  const g = ctx.createLinearGradient(0, 0, 0, 512)
  g.addColorStop(0, '#34373e')
  g.addColorStop(1, '#24262b')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 256, 512)
  ctx.fillStyle = 'rgba(0,0,0,0.45)'
  ctx.fillRect(0, 0, 4, 512) // seam between wall panels
  ctx.fillStyle = 'rgba(255,255,255,0.05)'
  ctx.fillRect(4, 0, 2, 512)
  // a dark skirting band at the bottom
  ctx.fillStyle = '#1c1d21'
  ctx.fillRect(0, 470, 256, 42)
  const t = new THREE.CanvasTexture(c)
  t.wrapS = THREE.RepeatWrapping
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

// the mirror picture with its brightest parts held back, so the ceiling lights don't glare in the floor
const SAMPLE = 'vec4 base = texture2DProj( tDiffuse, vUv );'
const SOFT_MIRROR = {
  ...Reflector.ReflectorShader,
  fragmentShader: Reflector.ReflectorShader.fragmentShader.replace(SAMPLE, `${SAMPLE}\n base.rgb = min(base.rgb, vec3(0.75));`),
}

// a mirror under a sheet of dark glass: the glass takes the car's shadow, the mirror shows the car
function GlassFloor() {
  const { w, d } = ROOM
  const mirror = useMemo(() => {
    const m = new Reflector(new THREE.PlaneGeometry(w, d), { textureWidth: 1024, textureHeight: 768, multisample: 2, clipBias: 0.002, shader: SOFT_MIRROR })
    m.rotation.x = -Math.PI / 2
    m.position.y = -0.006
    return m
  }, [w, d])
  useEffect(
    () => () => {
      mirror.geometry.dispose()
      mirror.dispose()
    },
    [mirror]
  )
  return (
    <>
      <primitive object={mirror} />
      <mesh rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[w, d]} />
        <meshStandardMaterial color="#1a1d24" roughness={0.9} envMapIntensity={0} transparent opacity={0.6} />
      </mesh>
    </>
  )
}

function Room() {
  const panels = useMemo(() => {
    const back = panelTexture()
    back.repeat.set(ROOM.w / 2.4, 1)
    const side = panelTexture()
    side.repeat.set(ROOM.d / 2.4, 1)
    return { back, side }
  }, [])
  const { w, d, h } = ROOM
  return (
    <group>
      <GlassFloor />
      {/* walls and ceiling */}
      <mesh position={[0, h / 2, -d / 2]} receiveShadow>
        <planeGeometry args={[w, h]} />
        <meshStandardMaterial map={panels.back} roughness={0.85} />
      </mesh>
      <mesh position={[-w / 2, h / 2, 0]} rotation-y={Math.PI / 2} receiveShadow>
        <planeGeometry args={[d, h]} />
        <meshStandardMaterial map={panels.side} roughness={0.85} />
      </mesh>
      <mesh position={[w / 2, h / 2, 0]} rotation-y={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[d, h]} />
        <meshStandardMaterial map={panels.side} roughness={0.85} />
      </mesh>
      <mesh position={[0, h, 0]} rotation-x={Math.PI / 2}>
        <planeGeometry args={[w, d]} />
        <meshStandardMaterial color="#0b0c0f" roughness={0.95} />
      </mesh>
      {/* rows of strip lights in housings */}
      {TUBES_X.map((x) => (
        <group key={x} position={[x, h - 0.1, 0]}>
          <mesh>
            <boxGeometry args={[0.34, 0.1, d - 0.4]} />
            <meshStandardMaterial color="#1d1e23" metalness={0.6} roughness={0.4} />
          </mesh>
          <mesh position-y={-0.06}>
            <boxGeometry args={[0.22, 0.03, d - 0.6]} />
            <meshBasicMaterial color={[4, 4.1, 4.4]} toneMapped={false} fog={false} />
          </mesh>
        </group>
      ))}
      {/* glowing light band across the back wall */}
      <mesh position={[0, 3.3, -d / 2 + 0.02]}>
        <planeGeometry args={[w - 4, 0.16]} />
        <meshBasicMaterial color={[3, 3.1, 3.4]} toneMapped={false} fog={false} />
      </mesh>
      <mesh position={[0, 0.06, -d / 2 + 0.02]}>
        <planeGeometry args={[w, 0.04]} />
        <meshBasicMaterial color={[0.9, 1.2, 2.4]} toneMapped={false} fog={false} />
      </mesh>
      <Props />
    </group>
  )
}

// a few workshop props along the back wall
function Props() {
  const { w, d } = ROOM
  const tyres = [0, 1, 2, 3]
  return (
    <group>
      {/* stack of tyres in the back-right corner */}
      <group position={[w / 2 - 1.6, 0, -d / 2 + 1.4]}>
        {tyres.map((i) => (
          <mesh key={i} position-y={0.17 + i * 0.32} rotation-x={Math.PI / 2} castShadow receiveShadow>
            <torusGeometry args={[0.36, 0.15, 14, 32]} />
            <meshStandardMaterial color="#141416" roughness={0.9} />
          </mesh>
        ))}
      </group>
      <WheelRack />
      <NeonSign />
    </group>
  )
}

// spare alloy wheels hung on a rail along the back wall, with a small spotlight on them
function Wheel() {
  const spokes = [0, 1, 2, 3, 4]
  return (
    <group>
      <mesh castShadow>
        <torusGeometry args={[0.34, 0.13, 16, 40]} />
        <meshStandardMaterial color="#121214" roughness={0.85} />
      </mesh>
      {/* dark barrel, silver spokes and centre cap */}
      <mesh rotation-x={Math.PI / 2}>
        <cylinderGeometry args={[0.27, 0.27, 0.12, 32, 1, true]} />
        <meshStandardMaterial color="#2a2b30" metalness={0.8} roughness={0.35} side={THREE.DoubleSide} />
      </mesh>
      {spokes.map((i) => (
        <mesh key={i} position-z={0.05} rotation-z={(i / spokes.length) * Math.PI * 2}>
          <boxGeometry args={[0.07, 0.5, 0.03]} />
          <meshStandardMaterial color="#c9ccd3" metalness={0.95} roughness={0.18} />
        </mesh>
      ))}
      <mesh position-z={0.07} rotation-x={Math.PI / 2}>
        <cylinderGeometry args={[0.06, 0.06, 0.03, 20]} />
        <meshStandardMaterial color="#d9dce2" metalness={1} roughness={0.15} />
      </mesh>
    </group>
  )
}

function WheelRack() {
  const { d } = ROOM
  const xs = [-7.0, -5.8, -4.6, -3.4]
  const z = -d / 2 + 0.38
  return (
    <group>
      <mesh position={[-5.2, 2.05, -d / 2 + 0.12]}>
        <boxGeometry args={[5.2, 0.08, 0.18]} />
        <meshStandardMaterial color="#1b1c20" metalness={0.7} roughness={0.35} />
      </mesh>
      {xs.map((x) => (
        <group key={x}>
          {/* hook from the rail */}
          <mesh position={[x, 1.98, -d / 2 + 0.25]}>
            <boxGeometry args={[0.05, 0.16, 0.2]} />
            <meshStandardMaterial color="#1b1c20" metalness={0.7} roughness={0.35} />
          </mesh>
          <group position={[x, 1.55, z]}>
            <Wheel />
          </group>
        </group>
      ))}
      <spotLight position={[-5.2, 3.6, -d / 2 + 2.4]} angle={0.55} penumbra={1} intensity={28} color="#fff1dc" />
    </group>
  )
}

// glowing neon "Roam & Roll" sign on the back wall, above the wheel rack: handwriting bent from
// one tube, with a stroke under it
const SIGN_FONT = '150px "Kaushan Script"'
function NeonSign() {
  const { d } = ROOM
  const tex = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 1024
    c.height = 320
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = 8
    const draw = () => {
      const ctx = c.getContext('2d')
      ctx.clearRect(0, 0, 1024, 320)
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.lineCap = ctx.lineJoin = 'round'
      ctx.font = `${SIGN_FONT}, cursive`
      const swash = new Path2D('M250 262 C 400 232, 620 232, 790 246 C 720 246, 640 252, 590 264')
      const pass = (color, blur, width) => {
        ctx.shadowColor = '#ff2e4d'
        ctx.shadowBlur = blur
        ctx.strokeStyle = ctx.fillStyle = color
        ctx.lineWidth = width
        ctx.strokeText('Roam & Roll', 512, 138)
        ctx.lineWidth = width + 5
        ctx.stroke(swash)
      }
      // wide glow, red glass, then the hot core
      pass('#ff2e4d', 46, 9)
      pass('#ff2e4d', 18, 7)
      ctx.shadowBlur = 8
      ctx.fillStyle = '#ffe3e7'
      ctx.fillText('Roam & Roll', 512, 138)
      ctx.strokeStyle = '#ffe3e7'
      ctx.lineWidth = 5
      ctx.stroke(swash)
      t.needsUpdate = true
    }
    draw()
    // redraw once the sign's font has loaded
    document.fonts?.load(SIGN_FONT).then(draw, () => {})
    return t
  }, [])
  return (
    <mesh position={[-5.2, 2.66, -d / 2 + 0.04]}>
      <planeGeometry args={[3.9, 1.21875]} />
      <meshBasicMaterial map={tex} color={[1.7, 1.7, 1.7]} transparent depthWrite={false} toneMapped={false} fog={false} />
    </mesh>
  )
}

// the camera starts on a front three-quarter view with the car centred in the open space between
// the title (`cover.top` px) and anything along the bottom (`cover.bottom` px)
function FitView({ cover }) {
  const { camera, size } = useThree()
  useEffect(() => {
    const h = Math.max(120, size.height - cover.top - cover.bottom)
    // tall screens get a wider lens (their side-to-side view is narrow), then the camera
    // backs off just enough to fit the car — never so far it leaves the room
    const aspect = size.width / size.height
    const fov = Math.min(62, Math.max(32, (2 * Math.atan(Math.tan((22 * Math.PI) / 180) / aspect) * 180) / Math.PI))
    camera.fov = fov
    const half = Math.atan(Math.tan((fov * Math.PI) / 360) * aspect)
    const fitWide = 6.4 / (2 * 9.27 * Math.tan(half))
    const fitTall = (2.6 / (2 * 9.27 * Math.tan((fov * Math.PI) / 360))) * (size.height / h)
    const k = Math.min(1.8, Math.max(1, fitWide, fitTall))
    camera.position.set(5.3 * k, 1.55 + (k - 1) * 0.8, 7.6 * k)
    const dy = (cover.bottom - cover.top) / 2
    if (dy) camera.setViewOffset(size.width, size.height, 0, dy, size.width, size.height)
    else camera.clearViewOffset()
    camera.updateProjectionMatrix()
  }, [camera, size.width, size.height, cover.top, cover.bottom])
  return null
}

// 360° button: walk the camera round the car at a steady pace (by time, so it's the same on any
// device), easing in when switched on and gliding to a stop when switched off
function Spin({ on }) {
  const controls = useThree((s) => s.controls)
  const speed = useRef(0) // 0..1 of full speed
  useFrame(({ camera }, delta) => {
    const dt = Math.min(delta, 0.1)
    speed.current += ((on ? 1 : 0) - speed.current) * (1 - Math.exp(-dt * 2.5))
    if (!controls || speed.current < 0.001) return
    const t = controls.target
    const a = dt * speed.current * ((Math.PI * 2) / 16) // full speed = one turn every 16 s
    const x = camera.position.x - t.x
    const z = camera.position.z - t.z
    camera.position.x = t.x + x * Math.cos(a) - z * Math.sin(a)
    camera.position.z = t.z + x * Math.sin(a) + z * Math.cos(a)
    camera.lookAt(t) // keep aiming at the car in the same frame (no wobble)
  })
  return null
}

export default function GarageRoom({ car, color, number = null, cover = { top: 0, bottom: 0 }, spinning = false }) {
  return (
    <>
      <color attach="background" args={['#0a0b0e']} />
      <fog attach="fog" args={['#0a0b0e', 11, 30]} />
      <FitView cover={cover} />
      <Spin on={spinning} />
      <OrbitControls
        makeDefault
        target={[0, 0.7, 0]}
        enablePan={false}
        enableDamping
        minDistance={5}
        maxDistance={26}
        minPolarAngle={0.55}
        maxPolarAngle={1.47}
      />

      {/* moody, cinematic light: a soft pool over the car, a cool rim from behind, little fill */}
      <hemisphereLight args={['#c9d2e6', '#2a2522', 0.28]} />
      <directionalLight position={[3, 8, 5]} intensity={0.9} color="#fff4e6" castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0003}>
        <orthographicCamera attach="shadow-camera" args={[-6, 6, 6, -6, 0.5, 20]} />
      </directionalLight>
      <spotLight position={[0.5, 5, 1.5]} angle={0.62} penumbra={0.85} intensity={150} color="#fff6ea" />
      <spotLight position={[-5, 3.2, -6]} angle={0.5} penumbra={1} intensity={90} color="#8fb0ff" />
      <spotLight position={[6, 2.2, -3]} angle={0.6} penumbra={1} intensity={40} color="#ffd2a8" />
      <pointLight position={[0, 3.2, -6.5]} intensity={10} distance={10} color="#e8ecff" />

      <Room />

      <Suspense fallback={null}>
        <group rotation-y={-Math.PI / 2 - 0.5 + (car.flip ? Math.PI : 0)}>
          <CarModel url={car.model} paint={car.paint} hide={car.hide} body={car.body} color={color} number={number} numberAt={car.flip ? 0.12 : -0.12} />
        </group>
        {/* the car never moves, so its soft floor shadow is drawn once, after the car has loaded */}
        <ContactShadows key={car.id} frames={1} position={[0, 0.005, 0]} opacity={0.85} scale={12} blur={2.2} far={2.5} />
      </Suspense>
      {/* nothing in the room moves either: don't redraw the shadow map every frame */}
      <StaticShadows />

      <Suspense fallback={null}>
        {/* the strip lights again as reflections in the paint and glass */}
        <Environment resolution={256} frames={1}>
          {TUBES_X.map((x) => (
            <Lightformer key={x} form="rect" intensity={5} color="#ffffff" position={[x, 5, 0]} rotation-x={Math.PI / 2} scale={[0.5, 15, 1]} />
          ))}
          <Lightformer form="rect" intensity={3} color="#ffffff" position={[0, 3.3, -8]} scale={[18, 0.3, 1]} />
          <Lightformer form="rect" intensity={0.8} color="#d9dce4" position={[0, 2.5, -8]} scale={[22, 5, 1]} />
          <Lightformer form="rect" intensity={0.4} color="#d9dce4" position={[0, 2.5, 8]} rotation-y={Math.PI} scale={[22, 5, 1]} />
        </Environment>
      </Suspense>

      {/* film look: lights glow softly, edges fall off, a touch of grain */}
      <EffectComposer multisampling={2}>
        <Bloom mipmapBlur intensity={0.55} luminanceThreshold={0.85} luminanceSmoothing={0.2} />
        <Noise opacity={0.035} premultiply />
        <Vignette eskil={false} offset={0.22} darkness={0.78} />
      </EffectComposer>
    </>
  )
}
