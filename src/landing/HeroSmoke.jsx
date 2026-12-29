import { useEffect, useRef } from 'react'

/*
 * Tyre smoke over the hero picture. Everything is measured in widths of that picture,
 * so the smoke stays on the tyre at every screen size.
 */
const HEIGHT = 1360 / 2560
const FLOOR = 0.342
// just behind the spinning back tyre, at the floor
const TYRE = { x: 0.764, y: 0.338, rate: 18, size: 0.62, push: 0.085, level: 0.4 }
const START = 0.7 // seconds, as the car comes to a stop
const rnd = (a, b) => a + Math.random() * (b - a)

/** A soft, uneven cloud: layered noise that fades towards the edge */
function makePuff(color) {
  const N = 128
  const c = document.createElement('canvas')
  c.width = c.height = N
  const g = c.getContext('2d')
  const img = g.createImageData(N, N)
  const layers = [4, 8, 16, 32].map((n) => ({ n, v: Float32Array.from({ length: (n + 1) ** 2 }, Math.random) }))
  const noise = ({ n, v }, x, y) => {
    const X = Math.floor((x * n) / N)
    const Y = Math.floor((y * n) / N)
    const s = (t) => t * t * (3 - 2 * t)
    const fx = s((x * n) / N - X)
    const fy = s((y * n) / N - Y)
    const at = (i, j) => v[j * (n + 1) + i]
    return (at(X, Y) * (1 - fx) + at(X + 1, Y) * fx) * (1 - fy) + (at(X, Y + 1) * (1 - fx) + at(X + 1, Y + 1) * fx) * fy
  }
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const f = layers.reduce((sum, l, k) => sum + noise(l, x, y) / 2 ** (k + 1), 0) / 0.9375
      const d = Math.hypot(x - 63.5, y - 63.5) / 64
      const a = Math.max(0, Math.min(1, (f - 0.22 - d * 0.34) * 2.6)) * Math.max(0, 1 - d * d) ** 1.4
      const light = 0.72 + 0.28 * (1 - y / N) + (f - 0.5) * 0.35 // lit from above
      img.data.set([color[0] * light, color[1] * light, color[2] * light, a * 255], (y * N + x) * 4)
    }
  g.putImageData(img, 0, 0)
  return c
}

export default function HeroSmoke() {
  const ref = useRef()

  useEffect(() => {
    const canvas = ref.current
    const g = canvas.getContext('2d')
    const grey = [0, 1, 2, 3].map(() => makePuff([196, 206, 200]))
    const red = makePuff([255, 62, 66]) // the light of the tyre's ring in fresh smoke
    const puffs = []
    let due = 0
    let time = 0

    const step = (dt) => {
      time += dt
      const burst = time < START ? 0 : time < START + 1.3 ? 1.9 : 0.8 + 0.3 * Math.sin(time * 0.9) + 0.15 * Math.sin(time * 2.3)
      const t = TYRE
      due += t.rate * burst * dt
      for (; due >= 1; due--)
        puffs.push({
          x: t.x + rnd(-0.008, 0.012), y: t.y - rnd(0, 0.006),
          vx: t.push * rnd(0.35, 1.5), vy: -rnd(0, 0.032) * t.size,
          r: 0.012 * t.size, grow: rnd(0.07, 0.125) * t.size,
          age: 0, life: rnd(1.8, 3.6), turn: rnd(0, 6.3), spin: rnd(-0.5, 0.5),
          level: t.level * rnd(0.55, 1), sway: rnd(0, 6.3), sprite: grey[Math.floor(rnd(0, 4))],
        })
      for (let i = puffs.length - 1; i >= 0; i--) {
        const p = puffs[i]
        p.age += dt
        if (p.age > p.life) {
          puffs.splice(i, 1)
          continue
        }
        p.vx *= 1 - 0.75 * dt
        p.vy -= 0.006 * dt // warm air rises
        p.x += (p.vx + Math.sin(p.sway + p.age * 1.7) * 0.008) * dt
        p.y = Math.min(p.y + p.vy * dt, FLOOR + 0.012)
        p.turn += p.spin * dt
        p.r = p.grow * (0.16 + 0.84 * (1 - Math.exp(-p.age * 1.1)))
      }
    }

    const draw = () => {
      const W = canvas.width
      g.setTransform(1, 0, 0, 1, 0, 0)
      g.clearRect(0, 0, W, canvas.height)
      for (const p of puffs) {
        const f = p.age / p.life
        const alpha = p.level * Math.min(1, p.age * 5) * (1 - f) ** 1.3
        const s = p.r * 2 * W
        // on the shiny floor, faint and upside down
        g.setTransform(1, 0, 0, -0.8, p.x * W, (FLOOR + (FLOOR - p.y) * 0.8 + p.r * 0.2) * W)
        g.rotate(p.turn)
        g.globalAlpha = alpha * 0.15
        g.drawImage(p.sprite, -s / 2, -s / 2, s, s)
        // thrown flat along the ground at first
        g.setTransform(1, 0, 0, 0.78, p.x * W, (p.y - p.r * 0.32) * W)
        g.rotate(p.turn)
        g.globalAlpha = alpha
        g.drawImage(p.sprite, -s / 2, -s / 2, s, s)
        if (p.age < 0.8) {
          g.globalAlpha = alpha * 0.38 * (1 - p.age / 0.8)
          g.drawImage(red, -s / 2, -s / 2, s, s)
        }
      }
    }

    const size = () => {
      // smoke is soft: half the sharpness looks the same and costs a quarter
      canvas.width = Math.min(1280, Math.round(canvas.clientWidth * 0.6))
      canvas.height = Math.round(canvas.width * HEIGHT)
      draw()
    }
    const resized = new ResizeObserver(size)

    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      for (let i = 0; i < 120; i++) step(1 / 30) // one still picture
      resized.observe(canvas)
      return () => resized.disconnect()
    }

    let frame = 0
    let last = 0
    const loop = (now) => {
      frame = requestAnimationFrame(loop)
      step(Math.max(0, Math.min(0.05, (now - last) / 1000)))
      last = now
      draw()
    }
    const seen = new IntersectionObserver(([e]) => {
      cancelAnimationFrame(frame)
      if (!e.isIntersecting) return
      last = performance.now()
      frame = requestAnimationFrame(loop)
    })
    resized.observe(canvas)
    seen.observe(canvas.parentElement)
    return () => {
      cancelAnimationFrame(frame)
      resized.disconnect()
      seen.disconnect()
    }
  }, [])

  return <canvas ref={ref} className="hero-smoke" aria-hidden="true" />
}
