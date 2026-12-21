import { Suspense } from 'react'
import Ground from './Ground'
import Road from './Road'
import Trees from './Trees'
import Props from './Props'
import Lake from './Lake'
import { GlbClouds } from '../shared/Clouds3D'
import VillageHouses from './VillageHouses'
import GrassCarpet from '../shared/GrassCarpet'
import { grassClear } from './villageLayout'
import { WORLD_SIZE } from './track'
import Pending from '../shared/Pending'

// The whole environment. The car will be added alongside this later.
export default function World() {
  return (
    <group>
      <Ground />
      <Road />
      <Lake />
      <Trees />
      <Props />
      {/* models stream in on their own, so the village shows right away */}
      <Suspense fallback={<Pending />}>
        <VillageHouses />
      </Suspense>
      {/* short grass covering all the open ground */}
      <GrassCarpet size={WORLD_SIZE} spacing={0.65} isClear={grassClear} />
      {/* the same white puff clouds as Island Circuit */}
      <Suspense fallback={<Pending />}>
        <GlbClouds count={14} radius={125} height={55} />
      </Suspense>
    </group>
  )
}
