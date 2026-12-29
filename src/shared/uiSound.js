import { openSound } from '../drive/sound'

/*
 * Button sounds in the style of a car game, made with Web Audio (no files):
 *   move   a soft double tick (arrows, tabs, colours)
 *   go     the tick, then an airy whoosh with a faint shimmer (Play, Drive, Next)
 *   start  the whoosh, bigger: it gathers, then opens with a soft boom (Start, Try again)
 *   back   a short falling whoosh
 *   locked two dull knocks
 */
let out, ctx, noise

function tone(type, from, to, level, length, at = 0) {
  const t = ctx.currentTime + at
  const o = ctx.createOscillator()
  const g = ctx.createGain()
  o.type = type
  o.frequency.setValueAtTime(from, t)
  o.frequency.exponentialRampToValueAtTime(to, t + length)
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(level, t + 0.006)
  g.gain.exponentialRampToValueAtTime(0.0001, t + length)
  o.connect(g).connect(out)
  o.start(t)
  o.stop(t + length + 0.02)
}

function air(from, to, level, length, at = 0, attack = 0.004, q = 1.1) {
  const t = ctx.currentTime + at
  const s = ctx.createBufferSource()
  const f = ctx.createBiquadFilter()
  const g = ctx.createGain()
  s.buffer = noise
  f.type = 'bandpass'
  f.Q.value = q
  f.frequency.setValueAtTime(from, t)
  f.frequency.exponentialRampToValueAtTime(to, t + length)
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(level, t + attack)
  g.gain.exponentialRampToValueAtTime(0.0001, t + length)
  s.connect(f).connect(g).connect(out)
  s.start(t, Math.random())
  s.stop(t + length + 0.02)
}

// how the whoosh swells and fades: [seconds, loudness]
const SWELL = [[0, 0], [0.09, 0.12], [0.17, 0.55], [0.26, 1], [0.34, 0.75], [0.45, 0.42], [0.65, 0.22], [0.85, 0.09], [1.15, 0]]
// the bigger one of the Start button, in two halves
const GATHER = [[0, 0], [0.15, 0.08], [0.3, 0.35], [0.42, 1], [0.5, 0]]
const OPEN = [[0, 0], [0.02, 1], [0.15, 0.65], [0.4, 0.32], [0.8, 0.1], [1.2, 0]]
function follow(g, keys, level, t) {
  g.gain.setValueAtTime(keys[0][1] * level, t)
  for (const [at, v] of keys.slice(1)) g.gain.linearRampToValueAtTime(v * level, t + at)
}

/** Rushing air between two pitches */
function rush(low, high, level, keys, at = 0) {
  const t = ctx.currentTime + at
  const s = ctx.createBufferSource()
  const g = ctx.createGain()
  let last = s
  for (const [type, hz] of [['highpass', low], ['highpass', low], ['lowpass', high], ['lowpass', high]]) {
    const f = ctx.createBiquadFilter()
    f.type = type
    f.frequency.value = hz
    last = last.connect(f)
  }
  s.buffer = noise
  s.loop = true
  follow(g, keys, level, t)
  last.connect(g).connect(out)
  s.start(t, Math.random())
  s.stop(t + keys[keys.length - 1][0] + 0.02)
}

/** One faint, steady tone inside the air */
function shimmer(hz, level, keys, at = 0) {
  const t = ctx.currentTime + at
  const o = ctx.createOscillator()
  const g = ctx.createGain()
  o.frequency.value = hz
  follow(g, keys, level, t)
  o.connect(g).connect(out)
  o.start(t)
  o.stop(t + keys[keys.length - 1][0] + 0.02)
}

/** A soft double tick, the second one lower, with a touch of room after it */
function click(level) {
  air(4300, 4000, level * 1.6, 0.034, 0, 0.002, 1.6)
  air(2700, 2300, level * 1.5, 0.045, 0.021, 0.003, 1.6)
  rush(1700, 5200, level * 0.05, [[0, 0], [0.04, 1], [0.08, 0.7], [0.13, 0]])
}

const SOUNDS = {
  move() {
    click(0.6)
  },
  go() {
    click(0.4) // answers the press at once
    rush(2100, 3900, 0.27, SWELL)
    rush(6600, 8600, 0.24, SWELL)
    rush(500, 2000, 0.035, SWELL)
    for (const [hz, level] of [[2960, 0.045], [3300, 0.07], [8820, 0.03]]) shimmer(hz, level, SWELL)
    shimmer(7750, 0.09, [[0, 0], [0.012, 1], [0.4, 0.6], [0.75, 0]], 0.2)
  },
  start() {
    click(0.45)
    // the air gathers, faster and faster
    rush(1500, 3900, 0.3, GATHER)
    rush(6600, 8600, 0.22, GATHER)
    shimmer(3300, 0.05, GATHER)
    // and opens up, with a soft boom under it
    tone('sine', 120, 44, 0.6, 0.7, 0.42)
    tone('sine', 240, 88, 0.22, 0.4, 0.42) // the part small speakers can play
    rush(400, 1800, 0.12, OPEN, 0.42)
    rush(2100, 3900, 0.3, OPEN, 0.42)
    rush(6600, 8600, 0.24, OPEN, 0.42)
    for (const [hz, level] of [[2960, 0.05], [3300, 0.07], [7750, 0.08], [8820, 0.03]]) shimmer(hz, level, OPEN, 0.42)
  },
  back() {
    tone('triangle', 170, 70, 0.4, 0.1)
    air(2200, 380, 0.34, 0.2, 0, 0.02)
  },
  locked() {
    tone('triangle', 120, 70, 0.6, 0.09)
    tone('triangle', 105, 60, 0.6, 0.11, 0.11)
  },
}

const GO = '.btn-primary, .is-main, .hero-play, .loc-card, .pick-card, .location-card'
function kindOf(el) {
  if (el.getAttribute('aria-disabled') === 'true' || el.classList.contains('locked')) return 'locked'
  if (/^\s*←/.test(el.textContent)) return 'back'
  if (el.dataset.sound) return el.dataset.sound
  return el.matches(GO) || /^#\/(play|my-car|garage)\b/.test(el.getAttribute('href') ?? '') ? 'go' : 'move'
}

export function playButton(kind, sound = openSound()) {
  if (!sound) return
  ;({ ctx, out, noise } = sound)
  SOUNDS[kind]()
}

/** One listener for every button and link in the game */
export function startButtonSounds() {
  document.addEventListener(
    'click',
    (e) => {
      const el = e.target.closest?.('button, a, [aria-disabled="true"]')
      if (!el || el.classList.contains('sound-button')) return
      playButton(kindOf(el))
    },
    true
  )
}
