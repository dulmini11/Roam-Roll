import { useLayoutEffect } from 'react'

// how many parts of the world are still waiting for their models
let waiting = 0
export const isPending = () => waiting > 0

/** Use as a Suspense fallback inside a location: the loading screen stays until none are left */
export default function Pending() {
  useLayoutEffect(() => {
    waiting++
    return () => void waiting--
  }, [])
  return null
}
