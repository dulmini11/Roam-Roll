import { useEffect } from 'react'
import { useThree } from '@react-three/fiber'
import { useProgress } from '@react-three/drei'

/**
 * The scenery doesn't move, so shadows don't need redrawing every frame (a big speed-up).
 * They're refreshed once a second while models are still arriving (for up to 30 seconds), so late
 * ones still get their shadows, then left alone.
 */
export default function StaticShadows() {
  const gl = useThree((s) => s.gl)
  useEffect(() => {
    gl.shadowMap.autoUpdate = false
    gl.shadowMap.needsUpdate = true
    let n = 0
    let quiet = 0 // seconds since anything was loading
    const timer = setInterval(() => {
      quiet = useProgress.getState().active ? 0 : quiet + 1
      if (quiet <= 3) gl.shadowMap.needsUpdate = true
      if (++n >= 30) clearInterval(timer)
    }, 1000)
    return () => {
      clearInterval(timer)
      gl.shadowMap.autoUpdate = true
    }
  }, [gl])
  return null
}
