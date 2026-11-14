import { useEffect } from 'react'
import { useThree } from '@react-three/fiber'
import World from './World'

// shadows are drawn once (and again shortly after loading) instead of every frame — a big speed-up
function StaticShadows() {
  const gl = useThree((s) => s.gl)
  useEffect(() => {
    gl.shadowMap.autoUpdate = false
    gl.shadowMap.needsUpdate = true
    const again = setTimeout(() => (gl.shadowMap.needsUpdate = true), 800)
    return () => {
      clearTimeout(again)
      gl.shadowMap.autoUpdate = true
    }
  }, [gl])
  return null
}

// Location 01: Maple Village — sky, lights and the village world
export default function Village() {
  return (
    <>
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

      <StaticShadows />
      <World />
    </>
  )
}
