import { openAudio } from './sound'

/*
 * The race music: one 32-second loop, made for this game. It has its own switch, apart from the car sound.
 * The file has half a second of the loop's other end on each side, so the repeat can't be heard.
 */
const FILE = '/sounds/race.mp3'
const KEY = 'roam-roll-music'
const LEVEL = 0.42
const EDGE = 0.5
const LENGTH = 32

let on = true
try {
  on = localStorage.getItem(KEY) !== 'off'
} catch { /* private window: music stays on */ }

const listeners = new Set()
export const isMusicOn = () => on
export const onMusicChange = (fn) => {
  listeners.add(fn)
  return () => listeners.delete(fn)
}
export function setMusicOn(v) {
  on = v
  try {
    localStorage.setItem(KEY, v ? 'on' : 'off')
  } catch { /* not saved */ }
  listeners.forEach((fn) => fn())
}

let file = null
const load = (ctx) =>
  (file ??= fetch(FILE)
    .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(`music ${r.status}`))))
    .then((data) => ctx.decodeAudioData(data))
    .catch(() => (file = null))) // no music this time; the next race tries again

/** Music for one race. Returns { hush(on), stop() }, or null where the browser has no sound. */
export function startMusic() {
  const ctx = openAudio()
  if (!ctx) return null
  const out = ctx.createGain()
  out.gain.value = 0
  out.connect(ctx.destination)
  let source = null
  let hushed = false
  let over = false

  const level = () => out.gain.setTargetAtTime(on && !hushed && !over ? LEVEL : 0, ctx.currentTime, 0.08)
  async function follow() {
    level()
    if (!on || source) return // switched off = silent, but it keeps its place
    const buffer = await load(ctx)
    if (!buffer || source || over || !on) return
    source = ctx.createBufferSource()
    source.buffer = buffer
    source.loop = true
    source.loopStart = EDGE
    source.loopEnd = EDGE + LENGTH
    source.connect(out)
    source.start(0, EDGE)
    level()
  }
  const forget = onMusicChange(follow)
  follow()

  return {
    /** Silence while the race is paused */
    hush(v) {
      hushed = v
      level()
    },
    stop() {
      over = true
      forget()
      level()
      source?.stop(ctx.currentTime + 0.5)
      setTimeout(() => out.disconnect(), 600)
    },
  }
}
