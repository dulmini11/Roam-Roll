import { useMemo } from 'react'
import GrassTufts from '../shared/GrassTufts'
import { scatterFree } from './layout'

// Grass tufts (from your grass model) spread over the island's free land
export default function Grass({ count = 2200 }) {
  const spots = useMemo(() => scatterFree(count, 91, { road: 8, pad: 2, coast: 6 }), [count])
  return <GrassTufts spots={spots} share={0.045} tile={120} />
}
