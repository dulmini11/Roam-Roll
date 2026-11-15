import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import CarModel from '../shared/CarModel'
import { CARS } from '../shared/cars'
import { roadCurve } from '../world/track'
import { circuit } from '../island/layout'
import { track as townTrack } from '../town/layout'
import { track as nightTrack } from '../night/layout'

/*
 * Dev-only "demo lap": a car drives the location's track with a chase camera.
 * Used to film the short clips that play behind the loading screen (open a location with ?demo in the URL).
 */

const LAPS = {
  village: { curve: roadCurve, car: '720s', speed: 16, start: 0.02, lift: 0.12 },
  island: { curve: circuit, car: 'p1', speed: 30, start: 0.17, lift: 0.1 },
  town: { curve: townTrack, car: 'stock-racer', speed: 30, start: 0.04, lift: 0.1 },
  night: { curve: nightTrack, car: 'p1', speed: 28, start: 0.955, lift: 0.1 },
}

export default function DemoLap({ world }) {
  const lap = LAPS[world]
  const car = CARS.find((c) => c.id === lap.car)
  const length = useMemo(() => lap.curve.getLength(), [lap])
  const ref = useRef()
  const camera = useThree((s) => s.camera)
  const look = useRef(new THREE.Vector3())
  const t0 = useRef(performance.now())
  // the recorder resets the clock so every clip starts at the same spot
  if (typeof window !== 'undefined') window.__demoReset = () => (t0.current = performance.now())

  useFrame(() => {
    // the recorder can step a fixed clock (window.__demoClock, seconds) so clips come out smooth
    const secs = window.__demoClock ?? (performance.now() - t0.current) / 1000
    const u = (lap.start + (secs * lap.speed) / length) % 1
    const p = lap.curve.getPointAt(u)
    const t = lap.curve.getTangentAt(u)
    const flat = new THREE.Vector3(t.x, 0, t.z).normalize()
    const g = ref.current
    g.position.set(p.x, p.y + lap.lift, p.z)
    g.rotation.set(0, Math.atan2(flat.x, flat.z) - Math.PI / 2 + (car.flip ? Math.PI : 0), 0)

    // chase camera on the track 10 m back, drifting slowly side to side for a filmic look
    const back = lap.curve.getPointAt((u - 10 / length + 1) % 1)
    const ahead = lap.curve.getPointAt((u + 8 / length) % 1)
    const side = new THREE.Vector3(flat.z, 0, -flat.x)
    const want = new THREE.Vector3(back.x, Math.max(back.y, p.y) + 3.4, back.z).addScaledVector(side, Math.sin(secs * 0.35) * 2.5)
    camera.position.lerp(want, secs < 0.1 ? 1 : 0.4)
    look.current.lerp(new THREE.Vector3(ahead.x, ahead.y + lap.lift + 1.2, ahead.z), secs < 0.1 ? 1 : 0.5)
    camera.lookAt(look.current)
  })

  return (
    <group ref={ref}>
      <CarModel url={car.model} paint={car.paint} hide={car.hide} />
      {/* a soft light riding with the car so it reads well, even at night */}
      <pointLight position={[0, 3.2, 0]} intensity={world === 'night' ? 40 : 12} distance={12} decay={2} />
    </group>
  )
}

/*
 * Dev tool: window.__recordLap(store, secs) films the demo lap frame by frame with a fixed clock
 * (smooth 30 fps however slow the scene renders) and returns a VP9 .webm file as bytes.
 */
if (typeof window !== 'undefined') {
  window.__recordLap = async (store, secs = 8, fps = 30, W = 960, H = 540) => {
    const out = document.createElement('canvas')
    out.width = W
    out.height = H
    const ctx = out.getContext('2d')
    const chunks = []
    let codec = 'vp09.00.10.08'
    let codecId = 'V_VP9'
    if (!(await VideoEncoder.isConfigSupported({ codec, width: W, height: H })).supported) {
      codec = 'vp8'
      codecId = 'V_VP8'
    }
    const encoder = new VideoEncoder({
      output: (c) => {
        const b = new Uint8Array(c.byteLength)
        c.copyTo(b)
        chunks.push({ key: c.type === 'key', t: Math.round(c.timestamp / 1000), b })
      },
      error: (e) => console.error(e),
    })
    encoder.configure({ codec, width: W, height: H, bitrate: 2200000, framerate: fps })
    const n = Math.round(secs * fps)
    for (let i = 0; i < n; i++) {
      window.__demoClock = i / fps
      store.advance(performance.now())
      ctx.drawImage(store.gl.domElement, 0, 0, W, H)
      const frame = new VideoFrame(out, { timestamp: Math.round((i * 1e6) / fps), duration: Math.round(1e6 / fps) })
      encoder.encode(frame, { keyFrame: i % (fps * 2) === 0 })
      frame.close()
      if (encoder.encodeQueueSize > 4) await new Promise((r) => setTimeout(r, 0))
    }
    await encoder.flush()
    window.__demoClock = undefined
    return webm(chunks, codecId, W, H, secs * 1000)
  }
}

// minimal WebM (Matroska) writer: header, one video track, a cluster per key frame
function webm(chunks, codecId, W, H, durationMs) {
  const text = new TextEncoder()
  const uint = (n) => {
    const b = []
    do {
      b.unshift(n & 0xff)
      n = Math.floor(n / 256)
    } while (n > 0)
    return new Uint8Array(b)
  }
  const id = (n) => uint(n)
  const size = (n) => {
    const b = new Uint8Array(8)
    b[0] = 0x01
    for (let i = 7, v = n; i > 0; i--, v = Math.floor(v / 256)) b[i] = v & 0xff
    return b
  }
  const cat = (arrs) => {
    const o = new Uint8Array(arrs.reduce((s, a) => s + a.length, 0))
    let p = 0
    for (const a of arrs) o.set(a, p), (p += a.length)
    return o
  }
  const el = (n, data) => {
    const d = Array.isArray(data) ? cat(data) : data
    return cat([id(n), size(d.length), d])
  }
  const f64 = (x) => {
    const b = new Uint8Array(8)
    new DataView(b.buffer).setFloat64(0, x)
    return b
  }
  const clusters = []
  let cur = null
  for (const c of chunks) {
    if (c.key || !cur) clusters.push((cur = { t: c.t, blocks: [] }))
    const hdr = new Uint8Array(4)
    hdr[0] = 0x81 // track 1
    new DataView(hdr.buffer).setInt16(1, c.t - cur.t)
    hdr[3] = c.key ? 0x80 : 0
    cur.blocks.push(el(0xa3, cat([hdr, c.b])))
  }
  const header = el(0x1a45dfa3, [
    el(0x4286, uint(1)), el(0x42f7, uint(1)), el(0x42f2, uint(4)), el(0x42f3, uint(8)),
    el(0x4282, text.encode('webm')), el(0x4287, uint(2)), el(0x4285, uint(2)),
  ])
  const info = el(0x1549a966, [el(0x2ad7b1, uint(1000000)), el(0x4489, f64(durationMs)), el(0x4d80, text.encode('roam-roll')), el(0x5741, text.encode('roam-roll'))])
  const tracks = el(0x1654ae6b, el(0xae, [el(0xd7, uint(1)), el(0x73c5, uint(1)), el(0x83, uint(1)), el(0x86, text.encode(codecId)), el(0xe0, [el(0xb0, uint(W)), el(0xba, uint(H))])]))
  const body = cat([info, tracks, ...clusters.map((c) => el(0x1f43b675, [el(0xe7, uint(c.t)), ...c.blocks]))])
  return cat([header, el(0x18538067, body)])
}
