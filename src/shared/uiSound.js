import { openSound } from '../drive/sound'

/*
 * Button sounds in the style of a car game, made with Web Audio (no files):
 *   move   a crisp gear-lever click (arrows, tabs, colours)
 *   go     a deep hit with a turbo whoosh (Play, Drive, Next, Start)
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

const SOUNDS = {
  move() {
    air(3200, 1800, 0.5, 0.035)
    tone('triangle', 210, 95, 0.4, 0.07)
    air(4200, 2600, 0.28, 0.03, 0.045)
  },
  go() {
    tone('sine', 150, 42, 0.85, 0.32)
    air(2600, 1400, 0.45, 0.04)
    air(380, 3800, 0.42, 0.42, 0.02, 0.2, 0.9)
    air(5200, 2400, 0.16, 0.22, 0.36, 0.02, 0.7) // the turbo lets go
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

const GO = '.btn-primary, .is-main, .hero-play, .rule, .loc-card, .pick-card, .location-card'
function kindOf(el) {
  if (el.getAttribute('aria-disabled') === 'true' || el.classList.contains('locked')) return 'locked'
  if (/^\s*←/.test(el.textContent)) return 'back'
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
