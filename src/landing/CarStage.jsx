import { Suspense, useEffect, useRef, useState } from 'react'
import { Canvas, useThree } from '@react-three/fiber'
import { ContactShadows, Environment, Lightformer, OrbitControls } from '@react-three/drei'
import CarModel from '../shared/CarModel'

// The car stands still (only the camera turns), so its shadow is drawn once per car
function OneShadow({ of }) {
  const gl = useThree((s) => s.gl)
  useEffect(() => {
    gl.shadowMap.autoUpdate = false
    gl.shadowMap.needsUpdate = true
  }, [gl, of])
  return null
}

// Only render while the stage is on screen (saves the GPU while scrolling)
function useInView(ref, margin) {
  const [inView, setInView] = useState(false)
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting), { rootMargin: margin })
    if (ref.current) io.observe(ref.current)
    return () => io.disconnect()
  }, [ref, margin])
  return inView
}

// Pull the camera back on narrow (portrait) screens so the whole car fits
function FitCamera({ position, lookY }) {
  const { camera, size } = useThree()
  useEffect(() => {
    const k = Math.max(1, 1.6 / (size.width / size.height))
    camera.position.set(position[0] * k, position[1] * k, position[2] * k)
    camera.lookAt(0, lookY, 0)
  }, [camera, size.width, size.height, position, lookY])
  return null
}

function NeonFloor({ color }) {
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} position-y={0.002}>
        <ringGeometry args={[3.05, 3.12, 96]} />
        <meshBasicMaterial color={color} toneMapped={false} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={0.001}>
        <ringGeometry args={[3.4, 3.42, 96]} />
        <meshBasicMaterial color={color} transparent opacity={0.35} toneMapped={false} />
      </mesh>
    </group>
  )
}

/**
 * Transparent 3D stage with a single car, studio lighting in the theme colours; drag to orbit.
 */
export default function CarStage({ car, camera = [6.5, 2.4, 7.5], fov = 30, lookY = 0.5, ready, onReady }) {
  const wrap = useRef()
  const inView = useInView(wrap, '100px')
  const near = useInView(wrap, '700px')
  const [started, setStarted] = useState(false)
  useEffect(() => {
    if (near) setStarted(true) // the first car downloads just before you scroll to it
  }, [near])

  return (
    <div ref={wrap} className="car-stage">
      {started && <Canvas
        shadows
        dpr={[1, 1.5]}
        frameloop={inView ? 'always' : 'demand'}
        camera={{ position: camera, fov }}
        gl={{ alpha: true, antialias: true }}
      >
        <FitCamera position={camera} lookY={lookY} />
        <ambientLight intensity={0.25} />
        <spotLight position={[0, 9, 3]} angle={0.45} penumbra={1} intensity={120} castShadow />
        <pointLight position={[-5, 1.2, -2]} color="#ff2e4d" intensity={60} />
        <pointLight position={[5, 1.2, 2]} color="#8b5cf6" intensity={60} />

        <Suspense fallback={null}>
          {/* own Suspense: the studio lights stay on while the next car downloads */}
          <Suspense fallback={null}>
            <CarModel key={car.id} url={car.model} paint={car.paint} hide={car.hide} rotation-y={car.flip ? Math.PI : 0} onReady={() => onReady(car.id)} />
          </Suspense>

          {/* local studio reflections, no downloads */}
          <Environment resolution={256} frames={1}>
            <Lightformer form="rect" intensity={3} color="#ffffff" position={[0, 6, 0]} rotation-x={Math.PI / 2} scale={[8, 3, 1]} />
            <Lightformer form="rect" intensity={5} color="#ff2e4d" position={[-6, 1.5, 0]} rotation-y={Math.PI / 2} scale={[12, 1.2, 1]} />
            <Lightformer form="rect" intensity={5} color="#8b5cf6" position={[6, 1.5, 0]} rotation-y={-Math.PI / 2} scale={[12, 1.2, 1]} />
            <Lightformer form="ring" intensity={2} color="#ffffff" position={[0, 2, 8]} scale={3} />
          </Environment>

          <OneShadow of={ready && car.id} />
          <ContactShadows key={ready ? car.id : ''} frames={1} position={[0, 0, 0]} opacity={0.85} scale={12} blur={2.4} far={3} color="#000000" />
        </Suspense>

        <NeonFloor color={car.glow} />

        <OrbitControls
          enablePan={false}
          enableZoom={false}
          autoRotate
          autoRotateSpeed={0.8}
          minPolarAngle={Math.PI / 3.2}
          maxPolarAngle={Math.PI / 2.1}
          target={[0, 0.6, 0]}
        />
      </Canvas>}
    </div>
  )
}
