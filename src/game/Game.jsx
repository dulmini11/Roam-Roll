import { lazy, Suspense } from 'react'
import { Canvas } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import { LOCATIONS } from '../locations/locations'
import './game.css'

// Each location's world is its own chunk, downloaded only when opened
const WORLDS = {
  village: lazy(() => import('../world/Village')),
  island: lazy(() => import('../island/Island')),
}

export default function Game({ locationId }) {
  const location = LOCATIONS.find((l) => l.id === locationId && l.available)
  const World = location && WORLDS[location.world]

  if (!World) {
    return (
      <div className="game-missing">
        <p>That location isn't open yet.</p>
        <a className="btn btn-primary" href="#/play">Choose a location</a>
      </div>
    )
  }

  const view = location.view

  return (
    <div className="game-screen" style={{ background: view.sky }}>
      <Canvas
        key={location.id}
        shadows
        dpr={[1, 1.5]}
        camera={{ position: view.camera, fov: 45, near: 0.5, far: view.far }}
        onCreated={(state) => {
          if (import.meta.env.DEV) window.__r3f = state
        }}
      >
        <Suspense fallback={null}>
          <World />
        </Suspense>

        <OrbitControls
          makeDefault
          target={[0, 0, 0]}
          maxPolarAngle={Math.PI / 2.15}
          minDistance={15}
          maxDistance={view.maxDistance}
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
