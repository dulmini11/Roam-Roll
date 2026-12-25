import { Suspense, useRef } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { ContactShadows, Environment, Lightformer, useProgress } from '@react-three/drei'
import CarModel from '../shared/CarModel'
import { getCarColor, getCarNumber } from '../shared/selectedCar'

const still = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

function Turntable({ car }) {
  const table = useRef()
  useFrame((_, dt) => {
    if (!still()) table.current.rotation.y += Math.min(dt, 0.1) * 0.25
  })
  return (
    <group ref={table} rotation-y={-0.6}>
      <CarModel
        url={car.model}
        length={4.6}
        paint={car.paint}
        hide={car.hide}
        body={car.body}
        color={getCarColor(car.id)}
        number={getCarNumber(car.id)}
        numberAt={car.flip ? 0.12 : -0.12}
        rotation-y={car.flip ? Math.PI : 0}
      />
    </group>
  )
}

/** The player's car, in their own colour and number, turning slowly */
export default function CarShow({ car }) {
  const { active, progress } = useProgress()
  return (
    <>
      <Canvas dpr={[1, 1.5]} camera={{ fov: 26, position: [0, 1.7, 9] }} onCreated={({ camera }) => camera.lookAt(0, 0.6, 0)}>
        <ambientLight intensity={0.9} />
        <directionalLight position={[4, 6, 5]} intensity={2.6} />
        <Suspense fallback={null}>
          <Turntable car={car} />
          <ContactShadows position={[0, 0.01, 0]} scale={9} blur={2.2} opacity={0.75} far={2} frames={1} />
          <Environment resolution={128} frames={1}>
            <Lightformer form="rect" intensity={7} position={[0, 5, 0]} rotation-x={Math.PI / 2} scale={[8, 3, 1]} />
            <Lightformer form="rect" intensity={4} position={[-6, 1.5, 3]} rotation-y={Math.PI / 2} scale={[8, 1, 1]} />
            <Lightformer form="rect" intensity={4} position={[6, 1.5, 3]} rotation-y={-Math.PI / 2} scale={[8, 1, 1]} />
          </Environment>
        </Suspense>
      </Canvas>
      {active && <p className="prog-loading">Loading car… {Math.round(progress)}%</p>}
    </>
  )
}
