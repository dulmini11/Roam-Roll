import { Suspense, useMemo } from 'react'
import StaticShadows from '../shared/StaticShadows'
import { GlbClouds } from '../shared/Clouds3D'
import { LeafyTrees } from '../world/Trees'
import { seededRandom } from '../world/track'
import TownTrack from './TownTrack'
import City from './City'
import { Grounds, Grandstands } from './Grounds'
import { distanceToTrack, inGrounds, streetSpots, STANDS } from './layout'

const SKY = '#a9d8f0'
const trackClear = (x, z) => distanceToTrack(x, z) > 12

// Location 03: a roval speedway in the middle of a town — everything is 3D, nothing to download
export default function Town() {
  const trees = useMemo(() => {
    const rand = seededRandom(31)
    // street trees along the sidewalks
    const street = streetSpots().trees.slice(0, 220).map((t) => ({ ...t, size: 0.45 + t.s * 0.3, p: 4 + (Math.floor(t.r * 40) % 4) }))
    // a few groups inside the speedway grounds, off the track and away from the stands
    const infield = []
    for (let i = 0; i < 900 && infield.length < 70; i++) {
      const x = (rand() * 2 - 1) * 230
      const z = (rand() * 2 - 1) * 125
      if (!inGrounds(x * 1.05, z * 1.08)) continue
      if (distanceToTrack(x, z) < 22) continue
      if (STANDS.some((s) => Math.abs(x - s.x) < (s.alongZ ? 20 : s.length / 2 + 6) && Math.abs(z - s.z) < (s.alongZ ? s.length / 2 + 6 : 20))) continue
      if (infield.some((t) => Math.hypot(t.x - x, t.z - z) < 7)) continue
      infield.push({ x, z, r: rand(), s: rand(), size: 0.6 + rand() * 0.6, p: rand() < 0.75 ? 4 + Math.floor(rand() * 4) : Math.floor(rand() * 4) })
    }
    return [...street, ...infield]
  }, [])

  return (
    <>
      <color attach="background" args={[SKY]} />
      <fog attach="fog" args={[SKY, 240, 620]} />
      <hemisphereLight args={['#fff6e6', '#8a9a70', 1]} />
      <directionalLight
        position={[160, 260, 120]}
        intensity={2.3}
        color="#fff1d6"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0005}
        shadow-camera-left={-400}
        shadow-camera-right={400}
        shadow-camera-top={300}
        shadow-camera-bottom={-300}
        shadow-camera-far={900}
      />
      <StaticShadows />

      <City />
      <Grounds />
      <TownTrack />
      <Grandstands />
      <LeafyTrees spots={trees} keepClear={trackClear} />

      <Suspense fallback={null}>
        <GlbClouds count={16} radius={330} height={110} />
      </Suspense>
    </>
  )
}
