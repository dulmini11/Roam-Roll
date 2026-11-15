import { lazy, Suspense } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import { LOCATIONS } from '../locations/locations'
import './game.css'

// Each location's world is its own chunk, downloaded only when opened
const WORLDS = {
  village: lazy(() => import('../world/Village')),
  island: lazy(() => import('../island/Island')),
  town: lazy(() => import('../town/Town')),
  night: lazy(() => import('../night/NightCity')),
}

// keeps the camera (and what it looks at) inside the location's bounds, above the ground
function CameraBounds({ bounds }) {
  const controls = useThree((s) => s.controls)
  const camera = useThree((s) => s.camera)
  useFrame(() => {
    if (!bounds || !controls) return
    const t = controls.target
    t.x = Math.min(bounds.x1, Math.max(bounds.x0, t.x))
    t.z = Math.min(bounds.z1, Math.max(bounds.z0, t.z))
    t.y = Math.min(40, Math.max(0, t.y))
    const m = bounds.margin ?? 0
    camera.position.x = Math.min(bounds.x1 + m, Math.max(bounds.x0 - m, camera.position.x))
    camera.position.z = Math.min(bounds.z1 + m, Math.max(bounds.z0 - m, camera.position.z))
    camera.position.y = Math.max(bounds.minY ?? 2, camera.position.y)
  })
  return null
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
          target={view.target ?? [0, 0, 0]}
          maxPolarAngle={Math.PI / 2.15}
          minDistance={15}
          maxDistance={view.maxDistance}
          enableDamping
        />
        <CameraBounds bounds={view.bounds} />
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
