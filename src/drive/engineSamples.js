/*
 * Builds the sound of an engine held at one speed, as a loop. An engine's note is a stack of tones
 * at multiples of how fast the crank turns: the loudest is the firing note (six per turn in a V12),
 * with quieter ones between that give it the growl. Every loop starts at the same crank angle and
 * uses the same phases, so two of them can be blended without cancelling each other out.
 */
export const SPEEDS = [0.9, 1.5, 2.3, 3.2, 4.2, 5.4, 7] // thousand rpm

// firing: puffs per turn of the crank · pitch: how high it is tuned · growl: loudness of the tones between, in dB
export const VOICES = {
  Super: { firing: 6, pitch: 0.78, growl: 0 },
  Hyper: { firing: 6, pitch: 0.83, growl: 2 },
  Race: { firing: 5, pitch: 1, growl: 1 },
  Street: { firing: 6, pitch: 0.7, growl: 3 },
}

const LOW = [0, -7, -12, -6, -14, -15] // dB of the tones below the firing note, by turns of the crank
const db = (v) => 10 ** (v / 20)
// the same "random" numbers every time, so all loops share their phases
const fixed = (k) => {
  const v = Math.sin(k * 127.1 + 11.7) * 43758.5453
  return v - Math.floor(v)
}

// a sine table: many times faster than Math.sin over millions of samples
const SIZE = 8192
const SINE = Float32Array.from({ length: SIZE }, (_, i) => Math.sin((i / SIZE) * Math.PI * 2))
const TURN = SIZE / (Math.PI * 2)

/** One loop of an engine at `rpm` thousand revs. Returns { data, rpm } with the exact speed it was made at. */
export function engineSample(rate, rpm, { firing, growl }, random = Math.random) {
  const turnHz = (rpm * 1000) / 60
  const turns = 2 * Math.round(turnHz * 1.25) // whole engine cycles, about 2.5 seconds
  const n = Math.round((turns / turnHz) * rate)
  const step = (Math.PI * 2 * turns) / n // crank angle per sample
  const out = new Float32Array(n)
  // tones at every half turn, up to where the exhaust swallows them
  for (let k = 1; k <= 120; k++) {
    const order = k / 2
    const hz = order * turnHz
    if (hz > Math.min(5200, rate * 0.42)) break
    let level
    if (order % firing === 0) level = -6.5 * (order / firing - 1) ** 0.75
    else if (k % 2) level = -25 - order * 0.35 + growl
    else if (order < firing) level = LOW[order] + growl
    else level = -15 - (order - firing) * 0.45 + growl
    level -= hz < 55 ? (55 - hz) * 0.3 : 0 // too deep to hear, only rattles the speaker
    level -= hz > 1600 ? ((hz - 1600) / 1000) * 3 : 0
    // a slow, slight waver: a real engine is never as even as an organ pipe
    const beats = 1 + Math.floor(fixed(k + 40) * 5)
    const w = (Math.PI * 2 * beats) / n
    const amount = 0.05 + fixed(k + 80) * 0.1
    const a = db(level)
    const p = fixed(k) * Math.PI * 2
    const fast = order * step * TURN
    const slow = w * TURN
    const from = p * TURN + SIZE // kept positive, so the table index never goes below 0
    for (let i = 0; i < n; i++) {
      const waver = SINE[(slow * i) & (SIZE - 1)]
      out[i] += a * SINE[(fast * i + from + waver * amount * 2 * TURN) & (SIZE - 1)] * (1 + amount * waver)
    }
  }
  // breath: air rushing with every puff
  let soft = 0
  let softer = 0
  const cut = 1 - Math.exp((-2 * Math.PI * 1800) / rate)
  for (let i = 0; i < n; i++) {
    soft += (random() * 2 - 1 - soft) * cut
    softer += (soft - softer) * 0.06
    out[i] += (soft - softer) * 0.55 * (0.55 + 0.45 * Math.cos(firing * step * i))
  }
  let sum = 0
  for (const v of out) sum += v * v
  const k = 0.24 / Math.sqrt(sum / n)
  for (let i = 0; i < n; i++) out[i] = Math.tanh(out[i] * k * 1.25) / 1.15
  return { data: out, rpm: (turns * rate * 0.06) / n }
}
