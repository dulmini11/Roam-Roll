import Ground from './Ground'
import Road from './Road'
import Trees from './Trees'
import Props from './Props'
import Lake from './Lake'
import { GlbClouds } from '../shared/Clouds3D'
import VillageHouses from './VillageHouses'
import GrassCarpet from '../shared/GrassCarpet'
import { grassClear } from './villageLayout'

// The whole environment. The car will be added alongside this later.
export default function World() {
  return (
    <group>
      <Ground />
      <Road />
      <Lake />
      <Trees />
      <Props />
      <VillageHouses />
      {/* short grass covering all the open ground */}
      <GrassCarpet size={240} spacing={0.65} isClear={grassClear} />
      {/* the same white puff clouds as Island Circuit */}
      <GlbClouds count={14} radius={115} height={42} />
    </group>
  )
}
