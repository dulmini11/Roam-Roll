import { Suspense, useMemo } from 'react'
import StaticShadows from '../shared/StaticShadows'
import Land from './Land'
import Circuit from './Circuit'
import Structures from './Structures'
import Balloons from './Balloons'
import Grass from './Grass'
import { forestSpots, groveSpots, palmSpots, scatterFree } from './layout'
import { Bushes, Rocks, Flowers } from '../world/Props'
import Palms from './Palms'
import { track } from './drive'
import { locate, wallAt } from '../drive/path'
import { GlbTrees, GlbClouds } from './GlbNature'
import Pending from '../shared/Pending'

const SKY = '#8fd3f5'

// nothing solid inside the barriers, where the player drives
const offTrack = ({ x, z }) => {
  const at = locate(track.path, x, z, -1, {})
  return at.d > wallAt(track.path, at.i, at.nx, at.nz) + 1
}

// Location 03: a winding race circuit on a forested island in the sea
export default function Island() {
  const nature = useMemo(
    () => {
      const palms = palmSpots()
      // the other trees make room for the palms
      const clear = (t) => palms.every((p) => (p.x - t.x) ** 2 + (p.z - t.z) ** 2 > 36)
      const trees = [
        ...forestSpots(3),
        // some loners in open fields
        ...scatterFree(50, 8, { road: 18 }).map((t) => ({ ...t, size: 0.4 + t.s * 1.2 })),
      ].filter(clear)
      const groves = groveSpots([...palms, ...trees])
      return {
        palms: [...palms, ...groves.palms],
        trees: [...trees, ...groves.trees],
        bushes: scatterFree(260, 12, { road: 9, pad: 3 }).filter(offTrack),
        rocks: scatterFree(60, 14, { road: 9, coast: 6 }).filter(offTrack),
        flowers: scatterFree(500, 15, { road: 8, pad: 2 }),
      }
    },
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

      <Suspense fallback={<Pending />}>
        <GlbTrees spots={nature.trees} />
        <Palms spots={nature.palms} />
      </Suspense>
      <Bushes items={nature.bushes} />
      <Rocks items={nature.rocks} />
      <Flowers items={nature.flowers} />
      <Grass />

      <Suspense fallback={<Pending />}>
        <GlbClouds />
      </Suspense>
      <Suspense fallback={<Pending />}>
        <Balloons />
      </Suspense>
    </>
  )
}
