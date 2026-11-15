import { useEffect } from 'react'
import { useThree } from '@react-three/fiber'

/**
 * The scenery doesn't move, so shadows don't need redrawing every frame (a big speed-up).
 * They're refreshed once a second for the first 30 seconds so models that stream in later
 * still get their shadows, then left alone.
 */
export default function StaticShadows() {
  const gl = useThree((s) => s.gl)
  useEffect(() => {
    gl.shadowMap.autoUpdate = false
    gl.shadowMap.needsUpdate = true
    let n = 0
    const timer = setInterval(() => {
      gl.shadowMap.needsUpdate = true
      if (++n >= 30) clearInterval(timer)
    }, 1000)
    return () => {
      clearInterval(timer)
      gl.shadowMap.autoUpdate = true
    }
  }, [gl])
  return null
}
