import { LOW_TOP, STOREY, cut, oval, rect } from '../town/buildings'

/*
 * Ocean Avenue's own buildings, made for this game: pastel art-deco hotels for the seafront, and
 * white balcony hotels and glass towers behind them. (b = the Builder in town/buildings.js)
 */
const WHITE = '#f4f1ea'

// front corners rounded, back square (same direction round as rect)
const rounded = (w, d, r) => {
  const arc = (cx, cz, from) =>
    Array.from({ length: 7 }, (_, i) => {
      const a = from - ((i / 6) * Math.PI) / 2
      return [cx + Math.cos(a) * r, cz + Math.sin(a) * r]
    })
  return [...arc(-w / 2 + r, d / 2 - r, Math.PI), ...arc(w / 2 - r, d / 2 - r, Math.PI / 2), [w / 2, -d / 2], [-w / 2, -d / 2]]
}
// "eyebrows": thin ledges that shade each row of windows
const ledges = (b, shape, h, out = 0.55, every = 1) => {
  for (let y = LOW_TOP + STOREY; y < h - 1; y += STOREY * every) b.slab(shape, y - 0.1, y + 0.12, WHITE, out)
}

export const OWN_MAKE = {
  deco_curve(b, w, d, h) {
    const s = rounded(w, d, 5)
    b.shops(s, WHITE)
    b.walls('stucco', s, LOW_TOP, h)
    ledges(b, s, h)
    b.roof(s, h, WHITE, 0.6)
    b.slab(s, h, h + 0.7, WHITE)
    // a tall fin with a round mast, the hotel's landmark
    b.box(0, LOW_TOP, d / 2 + 0.3, 1.6, h - LOW_TOP + 5, 0.9, '#ff7f6e')
    for (const x of [-1.5, 1.5]) b.box(x, LOW_TOP, d / 2 + 0.2, 0.35, h - LOW_TOP + 3, 0.7, WHITE)
  },
  deco_fin(b, w, d, h) {
    const s = rect(w, d)
    b.shops(s, WHITE, '#2f9d98')
    b.walls('stucco', s, LOW_TOP, h)
    ledges(b, s, h, 0.4)
    b.roof(s, h, WHITE, 0.4)
    // a stepped crest over the middle
    for (const [k, y] of [[0.62, 0], [0.4, 1.3], [0.18, 2.6]]) b.box(0, h + y, d / 2 - 0.5, w * k, 1.3, 1, WHITE)
    for (const x of [-0.9, 0, 0.9]) b.box(x, LOW_TOP, d / 2 + 0.15, 0.3, h - LOW_TOP + 3.9, 0.4, '#38b6ae')
  },
  deco_grand(b, w, d, h) {
    const s = rect(w, d)
    b.shops(s, WHITE, '#e07a5f')
    b.walls('stucco', s, LOW_TOP, h)
    ledges(b, s, h, 0.5)
    b.roof(s, h, WHITE, 0.6)
    // two corner towers and a lantern
    for (const x of [-1, 1]) {
      b.box(x * (w / 2 - 2.2), LOW_TOP, d / 2 - 1.8, 4.6, h - LOW_TOP + 2.4, 4.6, WHITE)
      b.box(x * (w / 2 - 2.2), h + 2.4, d / 2 - 1.8, 3, 1.4, 3, '#ff9d7a')
    }
    b.box(0, h, 0, 6, 3, 6, WHITE)
    b.box(0, h + 3, 0, 3.6, 2, 3.6, '#7fd1cb')
  },
  hotel(b, w, d, h) {
    b.shops(rect(w, d), WHITE)
    const s = rect(w - 2, d - 3)
    b.walls('flats', s, LOW_TOP, h)
    for (let y = LOW_TOP + STOREY; y < h - 1; y += STOREY) for (const f of [1, -1]) b.box(0, y - 0.14, f * (d / 2 - 0.7), w - 1, 0.28, 1.6, WHITE)
    for (const x of [-1, 1]) for (const f of [-1, 1]) b.box(x * (w / 2 - 0.8), LOW_TOP, f * (d / 2 - 0.9), 1, h - LOW_TOP + 1.6, 2.2, WHITE)
    b.roof(s, h, WHITE)
    b.box(w * 0.15, h, 0, w * 0.35, 3.4, d * 0.4, '#dfe9ec')
    b.box(w * 0.15, h + 3.4, 0, w * 0.45, 0.4, d * 0.6, WHITE)
  },
  hotel_oval(b, w, d, h) {
    b.shops(rect(w, d), WHITE)
    const s = oval(w - 3, d - 3, 22)
    b.walls('flats', s, LOW_TOP, h)
    for (let y = LOW_TOP + STOREY; y < h - 1; y += STOREY * 2) b.slab(s, y - 0.15, y + 0.15, WHITE, 1.2)
    b.roof(s, h, WHITE, 1.4)
    b.slab(oval(w * 0.5, d * 0.5, 22), h, h + 4, '#cfe3e8')
  },
  glass_fins(b, w, d, h) {
    const s = rect(w, d)
    b.shops(s, WHITE)
    b.walls('glass', s, LOW_TOP, h)
    // white fins running up all four sides
    for (let k = 0; k <= 4; k++) {
      const x = -w / 2 + (k / 4) * w
      const z = -d / 2 + (k / 4) * d
      for (const f of [1, -1]) {
        b.box(x, LOW_TOP, f * (d / 2 + 0.35), 0.5, h - LOW_TOP + 3, 0.9, WHITE)
        b.box(f * (w / 2 + 0.35), LOW_TOP, z, 0.9, h - LOW_TOP + 3, 0.5, WHITE)
      }
    }
    b.roof(s, h, WHITE)
  },
  sail(b, w, d, h) {
    b.shops(rect(w, d), WHITE)
    // six tiers, each a little narrower from one side, like a sail
    let y = LOW_TOP
    for (let k = 0; k < 6; k++) {
      const tw = w * (1 - k * k * 0.017)
      const s = cut(tw, d, 5).map(([x, z]) => [x - (w - tw) / 2, z])
      const y1 = LOW_TOP + ((h - LOW_TOP) * (k + 1)) / 6
      b.walls('glass', s, y, y1)
      b.slab(s, y1 - 0.3, y1 + 0.3, WHITE)
      y = y1
    }
    b.box(-w / 2 + 0.2, LOW_TOP, 0, 1, h - LOW_TOP + 14, 3, WHITE)
  },
}
