import { engineSample, SPEEDS, VOICES } from './engineSamples'
import { makeGearbox } from './gearbox'

/*
 * Every sound in the race, made here with Web Audio, so there are no files to download or credit.
 * The engine is a set of loops made at different revs (engineSamples.js), blended as the revs change.
 */
const KEY = 'roam-roll-sound'
const VOLUME = 0.6
const clamp = (v, a, b) => Math.min(b, Math.max(a, v))

let ctx = null
let master = null
let noise = null
let on = true
try {
  on = localStorage.getItem(KEY) !== 'off'
} catch { /* private window: sound stays on */ }

const listeners = new Set()
export const onSoundChange = (fn) => {
  listeners.add(fn)
  return () => listeners.delete(fn)
}
export const isSoundOn = () => on
export function setSoundOn(v) {
  on = v
  try {
    localStorage.setItem(KEY, v ? 'on' : 'off')
  } catch { /* not saved */ }
  if (ctx) master.gain.setTargetAtTime(on ? VOLUME : 0, ctx.currentTime, 0.03)
  wake()
  listeners.forEach((fn) => fn())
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

/** The browser's audio itself, for the music: it has its own switch. null = no sound to make */
export function openAudio() {
  open()
  wake()
  return ctx
}

/** For the button sounds: the same output, so the sound switch works for them too. null = no sound to make */
export function openSound() {
  if (!on || !open()) return null
  wake()
  return { ctx, out: master, noise }
}

// the loops of each kind of engine, made once and kept
const RATE = 32000
const RIVAL = 'Race'
const IDLE = 0.8 // thousand rpm
const voiceOf = (carClass) => (VOICES[carClass] ? carClass : 'Super')
const made = {}
const loop = (name, i) => ((made[name] ??= [])[i] ??= engineSample(RATE, SPEEDS[i], VOICES[name]))
const bank = (name) =>
  SPEEDS.map((_, i) => {
    const l = loop(name, i)
    if (!l.buffer) {
      l.buffer = ctx.createBuffer(1, l.data.length, RATE)
      l.buffer.copyToChannel(l.data, 0)
    }
    return l
  })

let worker = null
const asked = new Map() // 'Super 3' → a promise that resolves once that loop is there

/** Has the engine loops made in the background (nothing is made twice). Resolves when they're ready. */
export function prepareSound(carClass) {
  const jobs = [voiceOf(carClass), RIVAL].flatMap((name) => SPEEDS.map((_, i) => [name, i]))
  return Promise.all(
    jobs.map(([name, i]) => {
      const key = `${name} ${i}`
      if (!asked.has(key))
        asked.set(
          key,
          new Promise((done) => {
            if (made[name]?.[i]) return done()
            try {
              worker ??= new Worker(new URL('./engineWorker.js', import.meta.url), { type: 'module' })
            } catch {
              return done() // no workers here: startSound makes the loops itself
            }
            worker.addEventListener('message', ({ data }) => {
              if (data.name !== name || data.i !== i) return
              ;(made[name] ??= [])[i] ??= data.l
              done()
            })
            worker.addEventListener('error', () => done())
            worker.postMessage({ name, i, args: [RATE, SPEEDS[i], VOICES[name]] })
          })
        )
      return asked.get(key)
    })
  )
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

function makeEngine(name, bus, sources) {
  const tone = filter('lowpass', 900, 0.5)
  const out = silent(bus)
  chain(tone, out)
  const begin = ctx.currentTime + 0.05
  const { pitch } = VOICES[name]
  const loops = bank(name).map(({ buffer, rpm }) => {
    const src = ctx.createBufferSource()
    src.buffer = buffer
    src.loop = true
    const mix = silent(tone)
    src.connect(mix)
    // all loops start together and keep in step, so blending two never makes them cancel out
    src.playbackRate.value = IDLE / rpm
    src.start(begin)
    sources.push(src)
    return { src, mix, rpm }
  })
  return (revs, load, volume, t) => {
    const rpm = Math.max(IDLE, revs * pitch)
    // only the two loops either side of these revs are heard
    const now = clamp(rpm, loops[0].rpm, loops.at(-1).rpm)
    loops.forEach((l, i) => {
      const below = loops[i - 1]?.rpm
      const above = loops[i + 1]?.rpm
      let near = 0
      if (now <= l.rpm) near = below ? clamp((now - below) / (l.rpm - below), 0, 1) : 1
      else near = above ? clamp((above - now) / (above - l.rpm), 0, 1) : 1
      l.mix.gain.setTargetAtTime(Math.sin((near * Math.PI) / 2), t, 0.03)
      l.src.playbackRate.setTargetAtTime(rpm / l.rpm, t, 0.04)
    })
    tone.frequency.setTargetAtTime(1100 + rpm * 180 + load * (900 + rpm * 420), t, 0.12)
    out.gain.setTargetAtTime(volume, t, 0.1)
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

/** Starts the sounds of one race. Returns { update(frame), hush(on), stop() }, or null where the browser has no sound. */
export function startSound(carClass) {
  if (!open()) return null
  wake()
  const sources = []
  const bus = silent(master)
  bus.gain.setTargetAtTime(1, ctx.currentTime, 0.25)
  const own = makeEngine(voiceOf(carClass), bus, sources)

  // the nearest rival, heard from its own side
  const side = ctx.createStereoPanner()
  side.connect(bus)
  const other = makeEngine(RIVAL, side, sources)
  const otherGears = makeGearbox()

  const wind = makeNoise(bus, sources, filter('lowpass', 520))
  const squeal = makeNoise(bus, sources, filter('bandpass', 860, 9), filter('peaking', 1700, 3, 8))
  const scrub = makeNoise(bus, sources, filter('bandpass', 420, 1.2))

  const siren = ctx.createOscillator()
  siren.type = 'triangle'
  siren.frequency.value = 700
  const sirenGain = silent(side)
  chain(siren, filter('lowpass', 1500), sirenGain)
  siren.start()
  sources.push(siren)

  const events = ['pointerdown', 'keydown']
  events.forEach((e) => window.addEventListener(e, wake))
  const hidden = () => (document.hidden ? ctx.suspend().catch(() => {}) : wake())
  document.addEventListener('visibilitychange', hidden)

  let revs = 0.9
  let load = 0
  let braking = 0 // seconds the brakes have been hard on
  let lastTouch = -9
  let count = null

  function crash(force, t) {
    const loud = clamp(force / 14, 0.2, 1)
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
   * ratio: share of top speed · turning: { gear, rpm } from the gearbox · gas, brake: bool · slip: sideways m/s · speed: m/s · impact: how hard it just hit something
   * phase, clock: from the race · near: { away (metres), side (-1 left … 1 right), ratio, police } or null
   */
  function update({ ratio, turning, gas, brake, slip, speed, impact, phase, clock, near }, dt) {
    if (ctx.state !== 'running') return
    const t = ctx.currentTime
    const ended = phase === 'finished' || phase === 'busted'
    const revving = phase === 'countdown' && gas
    revs += ((revving ? 5.6 : turning.rpm) - revs) * (1 - Math.exp(-(revving ? 5 : 6) * dt))
    // lifting off is slow to be heard and only makes it a little duller, so the note never breaks up
    const push = (gas && phase === 'racing') || revving ? 1 : 0
    load += (push - load) * (1 - Math.exp(-(push > load ? 6 : 1.3) * dt))
    own(revs, load, ended ? 0.22 : 0.62 + load * 0.16, t)

    wind.setTargetAtTime(ratio * ratio * 0.3, t, 0.1)
    // tyres: only in a real slide, or after braking hard from speed for a moment
    const slide = clamp((Math.abs(slip) - 3.2) / 5, 0, 1) * clamp(Math.abs(speed) / 9, 0, 1)
    braking = brake && ratio > 0.4 && phase === 'racing' ? braking + dt : 0
    const locked = clamp((braking - 0.3) * 4, 0, 1)
    squeal.setTargetAtTime(Math.max(slide * 0.5, locked * 0.22), t, 0.09)
    // one bang per crash; staying against a barrier only scrapes
    if (impact > 0.2) {
      if (impact > 3 && t - lastTouch > 0.6) crash(impact, t)
      lastTouch = t
    }
    const scrape = t - lastTouch < 0.12 ? clamp(Math.abs(speed) / 25, 0, 1) * 0.3 : 0
    scrub.setTargetAtTime(Math.max(scrape, slide * 0.2), t, 0.08)

    const close = near && phase !== 'finished' ? 1 / (1 + (near.away / 9) ** 2) : 0
    if (near) side.pan.setTargetAtTime(clamp(near.side, -0.8, 0.8), t, 0.08)
    other(near ? otherGears(near.ratio, false).rpm * 0.94 : 0.9, 0.6, near?.police ? close * 0.2 : close * 0.32, t)
    if (near?.police) siren.frequency.setTargetAtTime(640 + Math.sin(t * Math.PI * 2 * 0.3) * 170, t, 0.02)
    sirenGain.gain.setTargetAtTime(near?.police && (phase === 'racing' || phase === 'busted') ? 0.11 / (1 + (near.away / 16) ** 2) : 0, t, 0.12)

    const tick = phase === 'countdown' ? Math.max(1, Math.ceil(clock)) : phase === 'racing' ? 0 : null
    if (tick !== count) {
      if (tick) beep(440, 0.16, t)
      else if (tick === 0 && count === 1) beep(880, 0.5, t)
      count = tick
    }
  }

  return {
    update,
    /** Silence while the race is paused */
    hush(on) {
      bus.gain.setTargetAtTime(on ? 0 : 1, ctx.currentTime, on ? 0.04 : 0.12)
    },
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
