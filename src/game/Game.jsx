import { Canvas } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import World from '../world/World'
import { LOCATIONS } from '../locations/locations'
import './game.css'

// Location 1: the village world
export default function Game({ locationId }) {
  const location = LOCATIONS.find((l) => l.id === locationId && l.available)

  if (!location) {
    return (
      <div className="game-missing">
        <p>That location isn't open yet.</p>
        <a className="btn btn-primary" href="#/play">Choose a location</a>
      </div>
    )
  }

  return (
    <div className="game-screen">
      <Canvas
        shadows
        dpr={[1, 1.5]}
        camera={{ position: [90, 75, 110], fov: 45, near: 0.5, far: 1000 }}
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

      <div className="game-top">
        <a className="game-back" href="#/play">← Locations</a>
        <div className="game-place">
          <span>Location {location.number}</span>
          <b>{location.name}</b>
        </div>
      </div>
      <div className="game-hint">Drag to orbit · scroll to zoom · right-drag to pan</div>
    </div>
  )
}
