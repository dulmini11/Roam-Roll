import { useMemo } from 'react'
import GrassCarpet from '../shared/GrassCarpet'
import { scatterFree } from './layout'

// Generated grass tufts over the island's free land — no model download needed
export default function Grass({ count = 20000 }) {
  const spots = useMemo(() => scatterFree(count, 91, { road: 8, pad: 2, coast: 6 }), [count])
  return <GrassCarpet spots={spots} scale={1.7} tile={120} />
}
