import Ground from './Ground'
import Road from './Road'
import Trees from './Trees'
import Props from './Props'
import Lake from './Lake'
import Clouds from './Clouds'

// The whole environment. The car will be added alongside this later.
export default function World() {
  return (
    <group>
      <Ground />
      <Road />
      <Lake />
      <Trees />
      <Props />
      <Clouds />
    </group>
  )
}
