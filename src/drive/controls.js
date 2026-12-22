import { useEffect, useRef } from 'react'

const KEYS = {
  ArrowUp: 'gas', KeyW: 'gas',
  ArrowDown: 'brake', KeyS: 'brake',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  Space: 'drift',
  KeyR: 'reset',
  KeyB: 'back',
}

/** Arrow keys / WASD. Returns a ref of held keys; `reset` stays true until the car has used it. */
export function useDriveKeys() {
  const keys = useRef({})
  useEffect(() => {
    const set = (e, on) => {
      const k = KEYS[e.code]
      if (!k || e.ctrlKey || e.metaKey || e.altKey) return
      if (e.code === 'Space' && e.target.closest?.('button, a')) return // Space presses the button
      e.preventDefault() // no page scrolling
      if (k === 'reset') {
        if (on && !e.repeat) keys.current.reset = true
      } else keys.current[k] = on
    }
    const down = (e) => set(e, true)
    const up = (e) => {
      const k = KEYS[e.code]
      if (k && k !== 'reset') keys.current[k] = false
    }
    // letting go of a key outside the window would leave it stuck on
    const clear = () => (keys.current = {})
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', clear)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      window.removeEventListener('blur', clear)
    }
  }, [])
  return keys
}
