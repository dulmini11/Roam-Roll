import { useEffect, useMemo } from 'react'
import { useThree } from '@react-three/fiber'
import Land from './Land'
import Circuit from './Circuit'
import Structures from './Structures'
import Balloons from './Balloons'
import Grass from './Grass'
import { forestSpots, scatterFree } from './layout'
import { Bushes, Rocks, Flowers } from '../world/Props'
import { GlbTrees, GlbClouds } from './GlbNature'

const SKY = '#8fd3f5'

// The island doesn't move, so draw the sun's shadows once instead of every frame (big speed-up)
function StaticShadows() {
  const gl = useThree((s) => s.gl)
  useEffect(() => {
    gl.shadowMap.autoUpdate = false
    gl.shadowMap.needsUpdate = true
    const again = setTimeout(() => (gl.shadowMap.needsUpdate = true), 500)
    return () => {
      clearTimeout(again)
      gl.shadowMap.autoUpdate = true
    }
  }, [gl])
  return null
}

// Location 02: a winding race circuit on a forested island in the sea
export default function Island() {
  const nature = useMemo(
    () => ({
      trees: [
        ...forestSpots(3),
        // some loners in open fields
        ...scatterFree(50, 8, { road: 18 }).map((t) => ({ ...t, size: 0.4 + t.s * 1.2 })),
      ],
      bushes: scatterFree(260, 12, { road: 9, pad: 3 }),
      rocks: scatterFree(60, 14, { road: 9, coast: 6 }),
      flowers: scatterFree(500, 15, { road: 8, pad: 2 }),
    }),
    []
  )

  return (
    <>
      <color attach="background" args={[SKY]} />
      <fog attach="fog" args={[SKY, 600, 1700]} />

      <hemisphereLight args={['#ffffff', '#6aa84f', 1]} />
      <directionalLight
        position={[180, 260, 140]}
        intensity={2.4}
        color="#fff4e2"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0005}
        shadow-camera-left={-340}
        shadow-camera-right={340}
        shadow-camera-top={260}
        shadow-camera-bottom={-260}
        shadow-camera-far={800}
      />

      <StaticShadows />
      <Land />
      <Circuit />
      <Structures />

      <GlbTrees spots={nature.trees} />
      <Bushes items={nature.bushes} />
      <Rocks items={nature.rocks} />
      <Flowers items={nature.flowers} />
      <Grass />

      <GlbClouds />
      <Balloons />
    </>
  )
}
