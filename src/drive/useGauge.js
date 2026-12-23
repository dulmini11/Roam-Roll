import { useEffect, useRef } from 'react'

/**
 * A square canvas redrawn every frame: paint(ctx, seconds since the last frame) works in a
 * `size` × `size` space whatever size the canvas has on the page.
 */
export function useGauge(size, paint) {
  const canvas = useRef()
  useEffect(() => {
    const el = canvas.current
    const ctx = el.getContext('2d')
    let id
    let last = performance.now()
    const draw = (now) => {
      id = requestAnimationFrame(draw)
      const px = Math.round(el.clientWidth * Math.min(2, window.devicePixelRatio || 1))
      if (!px) return // hidden
      if (el.width !== px) el.width = el.height = px
      ctx.setTransform(px / size, 0, 0, px / size, 0, 0)
      ctx.clearRect(0, 0, size, size)
      paint(ctx, Math.min(0.1, (now - last) / 1000))
      last = now
    }
    id = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(id)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return canvas
}
