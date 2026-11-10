import { Canvas } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import World from './world/World'

export default function App() {
  return (
    <>
      <Canvas shadows dpr={[1, 1.5]} camera={{ position: [90, 75, 110], fov: 45, near: 0.5, far: 1000 }}
        onCreated={(state) => {
          if (import.meta.env.DEV) window.__r3f = state
        }}
      >
        <color attach="background" args={['#bfe3f0']} />
        <fog attach="fog" args={['#bfe3f0', 160, 420]} />

        <hemisphereLight args={['#fff4e0', '#7bbf5c', 0.9]} />
        <directionalLight
          position={[80, 120, 50]}
          intensity={2.2}
          color="#fff1d6"
          castShadow
          shadow-mapSize={[2048, 2048]}
          shadow-bias={-0.0004}
          shadow-camera-left={-140}
          shadow-camera-right={140}
          shadow-camera-top={140}
          shadow-camera-bottom={-140}
          shadow-camera-far={400}
        />

        <World />

        <OrbitControls
          makeDefault
          target={[0, 0, 0]}
          maxPolarAngle={Math.PI / 2.15}
          minDistance={15}
          maxDistance={260}
          enableDamping
        />
      </Canvas>
      <div className="hint">Drag to orbit · scroll to zoom · right-drag to pan</div>
    </>
  )
}
