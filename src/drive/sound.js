import { engine } from './SpeedMeter'

/*
 * Every sound in the race, made here with Web Audio, so there are no files to download or credit.
 * The engine is one short loop of cylinder firings, played faster as the revs climb.
 */
const KEY = 'roam-roll-sound'
const VOLUME = 0.55
const BASE_RPM = 1.2 // thousand: engine speed at which the loop plays at normal speed
// how each kind of car sounds: firings per engine cycle, pitch, and how rough it is
const VOICES = {
  Hyper: { firings: 8, pitch: 1.05, rough: 0.35 },
  Super: { firings: 8, pitch: 0.95, rough: 0.25 },
  Race: { firings: 10, pitch: 1.18, rough: 0.2 },
  Street: { firings: 6, pitch: 0.95, rough: 0.3 },
}
const clamp = (v, a, b) => Math.min(b, Math.max(a, v))

let ctx = null
let master = null
let noise = null
let on = true
try {
  on = localStorage.getItem(KEY) !== 'off'
} catch { /* private window: sound stays on */ }

export const isSoundOn = () => on
export function setSoundOn(v) {
  on = v
  try {
    localStorage.setItem(KEY, v ? 'on' : 'off')
  } catch { /* not saved */ }
  if (ctx) master.gain.setTargetAtTime(on ? VOLUME : 0, ctx.currentTime, 0.03)
  wake()
}

// browsers keep sound off until the player has clicked or pressed a key
const wake = () => ctx?.state === 'suspended' && !document.hidden && ctx.resume().catch(() => {})

function open() {
  if (ctx) return ctx
  const Audio = window.AudioContext ?? window.webkitAudioContext
  if (!Audio) return null
  ctx = new Audio({ latencyHint: 'interactive' })
  master = ctx.createGain()
  master.gain.value = on ? VOLUME : 0
  const limit = ctx.createDynamicsCompressor() // keeps a crash on top of a loud engine from crackling
  limit.threshold.value = -10
  limit.ratio.value = 8
  master.connect(limit).connect(ctx.destination)
  noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
  const d = noise.getChannelData(0)
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  return ctx
}

// one second of an engine at 1,200 rpm: ten engine cycles, each cylinder a little different
function engineLoop({ firings, rough }) {
  const rate = ctx.sampleRate
  const buffer = ctx.createBuffer(1, rate, rate)
  const out = buffer.getChannelData(0)
  const cycles = 10
  const strength = Array.from({ length: firings }, (_, k) => 1 - rough * (((k * 7) % firings) / firings))
  const gap = rate / (cycles * firings)
  for (let c = 0; c < cycles; c++)
    for (let k = 0; k < firings; k++) {
      const start = Math.round((c * firings + k) * gap)
      const power = strength[k] * (0.94 + Math.random() * 0.12)
      for (let i = 0; i < gap * 4; i++) {
        const t = i / gap
        const thump = Math.sin(Math.PI * 2 * t * 0.5) * Math.exp(-t * 1.5)
        const crack = Math.sin(Math.PI * 2 * t * 1.5) * Math.exp(-t * 2.6) * 0.5
        const hiss = (Math.random() * 2 - 1) * Math.exp(-t * 5) * 0.16
        out[(start + i) % rate] += (thump + crack + hiss) * power
      }
    }
  let sum = 0
  let peak = 0
  for (const v of out) sum += v
  for (let i = 0; i < rate; i++) peak = Math.max(peak, Math.abs((out[i] -= sum / rate)))
  for (let i = 0; i < rate; i++) out[i] /= peak
  return buffer
}

const filter = (type, frequency, Q = 0.7, gain = 0) => {
  const f = ctx.createBiquadFilter()
  f.type = type
  f.frequency.value = frequency
  f.Q.value = Q
  f.gain.value = gain
  return f
}
const chain = (...nodes) => nodes.reduce((a, b) => (a.connect(b), b))

function silent(to) {
  const g = ctx.createGain()
  g.gain.value = 0
  g.connect(to)
  return g
}

function makeEngine(voice, bus, sources) {
  const src = ctx.createBufferSource()
  src.buffer = engineLoop(voice)
  src.loop = true
  const tone = filter('lowpass', 700)
  const out = silent(bus)
  chain(src, filter('peaking', 180, 0.8, 5), filter('peaking', 950, 1, 4), tone, out)
  src.start()
  sources.push(src)
  return (rpm, load, volume, t) => {
    src.playbackRate.setTargetAtTime((rpm / BASE_RPM) * voice.pitch, t, 0.035)
    tone.frequency.setTargetAtTime(420 + rpm * 210 + load * (900 + rpm * 380), t, 0.05)
    out.gain.setTargetAtTime(volume, t, 0.05)
  }
}

function makeNoise(bus, sources, ...filters) {
  const src = ctx.createBufferSource()
  src.buffer = noise
  src.loop = true
  const out = silent(bus)
  chain(src, ...filters, out)
  src.start(0, Math.random())
  sources.push(src)
  return out.gain
}

/** Starts the sounds of one race. Returns { update(frame), stop() }, or null where the browser has no sound. */
export function startSound(carClass) {
  if (!open()) return null
  wake()
  const sources = []
  const bus = silent(master)
  bus.gain.setTargetAtTime(1, ctx.currentTime, 0.25)
  const own = makeEngine(VOICES[carClass] ?? VOICES.Super, bus, sources)

  // the nearest rival, heard from its own side
  const side = ctx.createStereoPanner()
  side.connect(bus)
  const other = makeEngine(VOICES.Race, side, sources)

  const wind = makeNoise(bus, sources, filter('lowpass', 520))
  const squeal = makeNoise(bus, sources, filter('bandpass', 860, 9), filter('peaking', 1700, 3, 8))
  const scrub = makeNoise(bus, sources, filter('bandpass', 420, 1.2))

  const siren = ctx.createOscillator()
  siren.type = 'sawtooth'
  siren.frequency.value = 700
  const sirenGain = silent(side)
  chain(siren, filter('bandpass', 1100, 0.8), sirenGain)
  siren.start()
  sources.push(siren)

  const events = ['pointerdown', 'keydown']
  events.forEach((e) => window.addEventListener(e, wake))
  const hidden = () => (document.hidden ? ctx.suspend().catch(() => {}) : wake())
  document.addEventListener('visibilitychange', hidden)

  let revs = 0.9
  let gear = 'N'
  let shift = 0
  let lastCrash = 0
  let count = null

  function crash(force, t) {
    if (t - lastCrash < 0.14) return
    lastCrash = t
    const loud = clamp(force / 14, 0.12, 1)
    const bang = ctx.createBufferSource()
    bang.buffer = noise
    const g = ctx.createGain()
    g.gain.setValueAtTime(loud * 0.9, t)
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.16 + loud * 0.4)
    chain(bang, filter('lowpass', 900 + loud * 2600), g, bus)
    bang.start(t, Math.random(), 0.7)
    const thud = ctx.createOscillator()
    const tg = ctx.createGain()
    thud.frequency.setValueAtTime(130, t)
    thud.frequency.exponentialRampToValueAtTime(38, t + 0.22)
    tg.gain.setValueAtTime(loud, t)
    tg.gain.exponentialRampToValueAtTime(0.001, t + 0.3)
    chain(thud, tg, bus)
    thud.start(t)
    thud.stop(t + 0.32)
  }

  function beep(frequency, long, t) {
    const o = ctx.createOscillator()
    const g = ctx.createGain()
    o.type = 'triangle'
    o.frequency.value = frequency
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(0.35, t + 0.01)
    g.gain.setValueAtTime(0.35, t + long * 0.6)
    g.gain.exponentialRampToValueAtTime(0.001, t + long)
    chain(o, g, bus)
    o.start(t)
    o.stop(t + long + 0.02)
  }

  /**
   * ratio: share of top speed · gas, reverse: bool · slip: sideways m/s · speed: m/s · impact: how hard it just hit something
   * phase, clock: from the race · near: { away (metres), side (-1 left … 1 right), ratio, police } or null
   */
  function update({ ratio, gas, reverse, slip, speed, impact, phase, clock, near }, dt) {
    if (ctx.state !== 'running') return
    const t = ctx.currentTime
    const ended = phase === 'finished'
    const revving = phase === 'countdown' && gas
    const now = engine(ratio, reverse)
    if (now.gear !== gear) {
      if (gear !== 'N' && now.gear !== 'N') shift = 0.11 // the power drops for a moment
      gear = now.gear
    }
    shift -= dt
    revs += ((revving ? 6.2 : now.rpm) - revs) * (1 - Math.exp(-(revving ? 6 : 13) * dt))
    const load = shift > 0 ? 0 : (gas && phase === 'racing') || revving ? 1 : 0
    own(revs, load, ended ? 0.1 : 0.2 + load * 0.17 + revs * 0.012, t)

    wind.setTargetAtTime(ratio * ratio * 0.3, t, 0.1)
    const slide = clamp((Math.abs(slip) - 1.8) / 5, 0, 1) * clamp(Math.abs(speed) / 9, 0, 1)
    squeal.setTargetAtTime(slide * 0.75, t, 0.05)
    scrub.setTargetAtTime(slide * 0.3, t, 0.05)
    if (impact > 1.5) crash(impact, t)

    const close = near && !ended ? 1 / (1 + (near.away / 9) ** 2) : 0
    if (near) side.pan.setTargetAtTime(clamp(near.side, -0.8, 0.8), t, 0.08)
    other(near ? engine(near.ratio, false).rpm : 0.9, 0.6, near?.police ? close * 0.12 : close * 0.3, t)
    if (near?.police) siren.frequency.setTargetAtTime(880 + Math.sin(t * Math.PI * 2 * 0.42) * 330, t, 0.02)
    sirenGain.gain.setTargetAtTime(near?.police && phase === 'racing' ? 0.3 / (1 + (near.away / 22) ** 2) : 0, t, 0.12)

    const tick = phase === 'countdown' ? Math.max(1, Math.ceil(clock)) : phase === 'racing' ? 0 : null
    if (tick !== count) {
      if (tick) beep(440, 0.16, t)
      else if (tick === 0 && count === 1) beep(880, 0.5, t)
      count = tick
    }
  }

  return {
    update,
    stop() {
      events.forEach((e) => window.removeEventListener(e, wake))
      document.removeEventListener('visibilitychange', hidden)
      const t = ctx.currentTime
      bus.gain.setTargetAtTime(0, t, 0.05)
      sources.forEach((s) => s.stop(t + 0.3))
      setTimeout(() => bus.disconnect(), 400)
    },
  }
}
