import { Suspense } from 'react'
import { Environment, Lightformer } from '@react-three/drei'
import { EffectComposer, Bloom, Vignette } from '@react-three/postprocessing'
import StaticMerge from '../shared/StaticMerge'
import StaticShadows from '../shared/StaticShadows'
import Table from './Table'
import MiniTrack from './MiniTrack'
import Scenery from './Scenery'
import MiniCars from './MiniCars'
import Room from './Room'
import Pending from '../shared/Pending'

// Location 02: a slot-car track on a neon-edged table in a dark room, everything toy sized
export default function MiniRaceway() {
  return (
    <>
      <color attach="background" args={['#05070a']} />
      <hemisphereLight args={['#7fa8bd', '#0a0d12', 0.38]} />
      {/* soft white room light over the table */}
      <directionalLight
        position={[-90, 185, 60]}
        intensity={1.25}
        color="#e6f3ff"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0005}
        shadow-camera-left={-250}
        shadow-camera-right={250}
        shadow-camera-top={250}
        shadow-camera-bottom={-250}
        shadow-camera-far={600}
      />
      {/* the neon's blue light on cars, stands and room */}
      <pointLight position={[-20, 26, 150]} color="#19b9f0" intensity={55} distance={230} decay={1} />
      <pointLight position={[-10, 26, -110]} color="#19b9f0" intensity={50} distance={220} decay={1} />
      {/* white light on the giant wheel's face */}
      <pointLight position={[-55, 85, 125]} color="#ffffff" intensity={85} distance={170} decay={1} />
      <pointLight position={[0, 40, -250]} color="#1590c8" intensity={90} distance={420} decay={1} />
      <StaticShadows />
      {/* reflections for car paint: white softbox above, blue strips at the sides */}
      <Environment frames={1} resolution={128}>
        <color attach="background" args={['#0a0e13']} />
        <Lightformer position={[0, 6, 0]} rotation-x={Math.PI / 2} scale={[6, 10, 1]} intensity={1.6} />
        <Lightformer position={[-7, 1, 0]} rotation-y={Math.PI / 2} scale={[12, 0.8, 1]} intensity={3} color="#20c4ff" />
        <Lightformer position={[7, 1, 0]} rotation-y={-Math.PI / 2} scale={[12, 0.8, 1]} intensity={3} color="#20c4ff" />
      </Environment>

      <StaticMerge>
        <Room />
        <Table />
        <MiniTrack />
        <Scenery />
      </StaticMerge>
      <Suspense fallback={<Pending />}>
        <MiniCars />
      </Suspense>

      <EffectComposer multisampling={2}>
        <Bloom mipmapBlur intensity={0.65} luminanceThreshold={0.85} luminanceSmoothing={0.2} />
        <Vignette eskil={false} offset={0.2} darkness={0.75} />
      </EffectComposer>
    </>
  )
}
