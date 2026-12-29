import * as THREE from 'three'
import { useMemo } from 'react'
import { useTexture } from '@react-three/drei'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { KIT } from './layout'

/*
 * Downtown's buildings, made for this game: walls with drawn fronts (public/textures/town), a row of shops at
 * street level, and plain parts (cornices, awnings, roofs, crowns) coloured per corner so they draw together.
 */
export const FRONTS = ['brick', 'stucco', 'stone', 'slab', 'glass', 'flats', 'ribs', 'shops']
export const frontUrl = (name) => `/textures/town/${name}.webp`

// windows across one picture, and metres per window. Every picture is 4 storeys tall.
const WALL = { brick: [4, 3], stucco: [4, 3.4], stone: [5, 3], slab: [6, 3.4], glass: [6, 3], flats: [4, 4], ribs: [8, 2.4], shops: [4, 5] }
export const STOREY = 3.7
const SHOP = 4.6

export const rect = (w, d, x = 0, z = 0) => [[x - w / 2, z + d / 2], [x + w / 2, z + d / 2], [x + w / 2, z - d / 2], [x - w / 2, z - d / 2]]
export const oval = (w, d, n = 28) =>
  Array.from({ length: n }, (_, i) => {
    const a = (-i / n) * Math.PI * 2
    return [(Math.cos(a) * w) / 2, (Math.sin(a) * d) / 2]
  })
// a rectangle with its corners cut off
export const cut = (w, d, c) => [
  [-w / 2 + c, d / 2], [w / 2 - c, d / 2], [w / 2, d / 2 - c], [w / 2, -d / 2 + c],
  [w / 2 - c, -d / 2], [-w / 2 + c, -d / 2], [-w / 2, -d / 2 + c], [-w / 2, d / 2 - c],
]

class Builder {
  geos = new Map()

  add(material, geometry) {
    if (!this.geos.has(material)) this.geos.set(material, [])
    this.geos.get(material).push(geometry)
  }

  /** Walls round a footprint, windows running on from one side to the next */
  walls(name, shape, y0, y1) {
    const [across, metres] = WALL[name]
    const v = name === 'shops' ? 1 : Math.max(1, Math.round((y1 - y0) / STOREY)) / 4
    const round = shape.length > 12
    const pos = []
    const nor = []
    const uv = []
    const lengths = shape.map((a, i) => Math.hypot(shape[(i + 1) % shape.length][0] - a[0], shape[(i + 1) % shape.length][1] - a[1]))
    const total = lengths.reduce((s, l) => s + l, 0)
    const rounds = Math.max(1, Math.round(total / metres)) / across // whole windows round a curved wall
    let u = 0
    shape.forEach((a, i) => {
      const b = shape[(i + 1) % shape.length]
      const l = lengths[i]
      const du = round ? (l / total) * rounds : Math.max(1, Math.round(l / metres)) / across
      const nx = -(b[1] - a[1]) / l
      const nz = (b[0] - a[0]) / l
      pos.push(a[0], y0, a[1], b[0], y0, b[1], b[0], y1, b[1], a[0], y0, a[1], b[0], y1, b[1], a[0], y1, a[1])
      for (let k = 0; k < 6; k++) nor.push(nx, 0, nz)
      uv.push(u, 0, u + du, 0, u + du, v, u, 0, u + du, v, u, v)
      u += du
    })
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
    this.add(name, g)
  }

  plain(geometry, color) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry
    g.deleteAttribute('uv')
    const c = new THREE.Color(color)
    g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: g.attributes.position.count }, () => [c.r, c.g, c.b]).flat(), 3))
    this.add('plain', g)
  }

  /** A solid slab over a footprint: roofs, cornices, ledges. grow = how far it sticks out */
  slab(shape, y0, y1, color, grow = 0) {
    const pts = shape.map(([x, z]) => {
      const l = Math.hypot(x, z) || 1
      return shape.length === 4 ? new THREE.Vector2(x + Math.sign(x) * grow, -(z + Math.sign(z) * grow)) : new THREE.Vector2(x + (x / l) * grow, -(z + (z / l) * grow))
    })
    const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts), { depth: y1 - y0, bevelEnabled: false })
    this.plain(g.rotateX(-Math.PI / 2).translate(0, y0, 0), color)
  }

  box(x, y, z, w, h, d, color) {
    this.plain(new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z), color)
  }

  /** The flat roof: a grey floor behind a low wall, with a cornice under it */
  roof(shape, y, trim, cornice = 0.35) {
    this.slab(shape, y - 0.9, y - 0.3, trim, cornice)
    this.slab(shape, y - 0.05, y, '#a49e95', -0.1)
    if (shape.length === 4) {
      const [[x0, z1], [x1], [, z0]] = shape
      const t = 0.35
      for (const z of [z0 + t / 2, z1 - t / 2]) this.box((x0 + x1) / 2, y - 0.3, z, x1 - x0, 1.2, t, trim)
      for (const x of [x0 + t / 2, x1 - t / 2]) this.box(x, y - 0.3, (z0 + z1) / 2, t, 1.2, z1 - z0, trim)
    }
  }

  /** Shops all round the street floor, with a ledge over them and awnings on the street side */
  shops(shape, trim, awning) {
    this.walls('shops', shape, 0, SHOP)
    this.slab(shape, SHOP, SHOP + 0.45, trim, 0.4)
    if (!awning) return
    const [[x0, z1], [x1]] = shape
    const n = Math.max(1, Math.round((x1 - x0) / 5))
    const w = (x1 - x0) / n
    for (let i = 0; i < n; i++) {
      const g = new THREE.BoxGeometry(w - 0.7, 0.1, 1.7).rotateX(0.42)
      this.plain(g.translate(x0 + (i + 0.5) * w, 3.75, z1 + 0.75), i % 2 ? '#efe9dc' : awning)
    }
  }
}

const STONE = '#d9ccb4'
const WHITE = '#e9e5dc'
export const LOW_TOP = SHOP + 0.45 // where the walls above the shops begin

// what each kind looks like. w, d and roof come from the layout, so the streets stay as they were.
const MAKE = {
  deco_small(b, w, d, h) {
    const s = rect(w, d)
    b.shops(s, WHITE, '#c4554a')
    b.walls('stucco', s, LOW_TOP, h)
    b.roof(s, h, WHITE)
    // a stepped art-deco crest with a fin down the front
    b.box(0, h, d / 2 - 0.4, w * 0.46, 1.6, 0.8, WHITE)
    b.box(0, h + 1.6, d / 2 - 0.4, w * 0.24, 1.2, 0.8, WHITE)
    b.box(0, LOW_TOP, d / 2 + 0.25, 0.7, h - LOW_TOP + 3.4, 0.6, '#5fa39d')
  },
  deco_low(b, w, d, h) {
    const s = rect(w, d)
    b.shops(s, WHITE, '#3f7f86')
    b.walls('stucco', s, LOW_TOP, h)
    b.roof(s, h, '#d98f79', 0.6)
  },
  stone(b, w, d, h) {
    const s = rect(w, d)
    b.shops(s, STONE, '#3d5a45')
    b.walls('stone', s, LOW_TOP, h)
    b.slab(s, h - STOREY - 0.2, h - STOREY + 0.15, STONE, 0.3)
    b.roof(s, h, STONE, 0.8)
  },
  brick(b, w, d, h) {
    const s = rect(w, d)
    b.shops(s, '#d8cdb8', '#2f4a63')
    b.walls('brick', s, LOW_TOP, h)
    b.roof(s, h, '#d8cdb8', 0.55)
  },
  pink_shop(b, w, d, h) {
    const s = rect(w, d)
    b.shops(s, STONE, '#8c3b3b')
    b.walls('brick', s, LOW_TOP, h)
    for (const x of [-w / 2 + 0.6, w / 2 - 0.6]) b.box(x, LOW_TOP, d / 2 + 0.1, 1.2, h - LOW_TOP, 0.5, STONE)
    b.roof(s, h, STONE, 0.6)
  },
  blue_shop(b, w, d, h) {
    const s = rect(w, d)
    b.shops(s, WHITE, '#35618a')
    b.walls('stone', s, LOW_TOP, h - STOREY * 1.2)
    b.slab(s, h - STOREY * 1.2 - 0.3, h - STOREY * 1.2 + 0.2, WHITE, 0.5)
    b.walls('glass', rect(w - 2.4, d - 2.4), h - STOREY * 1.2, h) // a glass top floor, set back
    b.roof(rect(w - 2.4, d - 2.4), h, WHITE, 0.7)
  },
  bank(b, w, d, h) {
    const s = rect(w, d)
    b.shops(s, STONE)
    b.walls('stone', s, LOW_TOP, h * 0.72)
    b.roof(s, h * 0.72, STONE, 0.5)
    const t = rect(w * 0.76, d * 0.76)
    b.walls('stone', t, h * 0.72, h)
    b.roof(t, h, STONE, 0.4)
    b.plain(new THREE.ConeGeometry(w * 0.5, 5, 4).rotateY(Math.PI / 4).translate(0, h + 2.6, 0), '#5d8a78') // green copper roof
  },
  beige_tower(b, w, d, h) {
    const s = rect(w, d)
    b.shops(s, STONE)
    b.walls('ribs', s, LOW_TOP, h)
    b.roof(s, h, STONE)
  },
  ribs(b, w, d, h) {
    const s = rect(w, d)
    b.shops(s, WHITE)
    b.walls('ribs', s, LOW_TOP, h)
    b.roof(s, h, WHITE, 0.7)
    b.box(w * 0.2, h, 0, w * 0.2, 3.2, d * 0.5, '#c9c2b4') // lift house
  },
  condo(b, w, d, h) {
    const s = rect(w, d)
    b.shops(s, WHITE)
    b.walls('flats', s, LOW_TOP, h)
    // balcony slabs along the two long sides
    for (let y = LOW_TOP + STOREY; y < h - 2; y += STOREY * 2) for (const f of [1, -1]) b.box(0, y - 0.15, f * (d / 2 + 0.55), w * 0.94, 0.3, 1.1, WHITE)
    b.roof(s, h, WHITE)
    b.box(0, h, 0, w * 0.3, 3, d * 0.4, '#d5d0c6')
  },
  office(b, w, d, h) {
    const s = rect(w, d)
    b.shops(s, '#c9c4ba')
    b.walls('slab', s, LOW_TOP, h)
    b.roof(s, h, '#c9c4ba')
  },
  glass(b, w, d, h) {
    const s = cut(w, d, 4)
    b.walls('shops', s, 0, SHOP)
    b.slab(s, SHOP, LOW_TOP, '#c5ccd0', 0.5)
    b.walls('glass', s, LOW_TOP, h)
    b.roof(s, h, '#c5ccd0', 0.3)
    const t = cut(w * 0.6, d * 0.6, 3)
    b.walls('glass', t, h, h + 5)
    b.roof(t, h + 5, '#c5ccd0', 0.3)
  },
  apart(b, w, d, h) {
    const s = rect(w, d)
    b.shops(s, WHITE)
    b.walls('flats', s, LOW_TOP, h)
    for (const x of [-w / 4, w / 4]) for (const f of [1, -1]) b.box(x, LOW_TOP, f * (d / 2), 2.6, h - LOW_TOP + 2, 2.4, '#cbb89c')
    b.roof(s, h, WHITE)
  },
  tower_step(b, w, d, h) {
    const tiers = [[1, 0, 0.55], [0.8, 0.55, 0.82], [0.58, 0.82, 1]]
    b.shops(rect(w, d), '#c5ccd0')
    for (const [k, a, z] of tiers) {
      const s = cut(w * k, d * k, 3 * k)
      b.walls('glass', s, Math.max(LOW_TOP, a * h), z * h)
      b.roof(s, z * h, '#d3d8da', 0.5)
    }
    b.box(0, h, 0, 0.7, 16, 0.7, '#8d959b')
  },
  tower_round(b, w, d, h) {
    const s = oval(w, d)
    b.walls('shops', s, 0, SHOP)
    b.slab(s, SHOP, LOW_TOP, WHITE, 0.6)
    b.walls('slab', s, LOW_TOP, h)
    b.roof(s, h, WHITE, 0.5)
    const t = oval(w * 0.6, d * 0.6)
    b.walls('glass', t, h, h + 6)
    b.roof(t, h + 6, WHITE, 0.4)
  },
  tower_grey(b, w, d, h) {
    const s = rect(w, d)
    b.shops(s, '#b9b4ab')
    b.walls('slab', s, LOW_TOP, h)
    // four corner piers running up past the roof
    for (const x of [-1, 1]) for (const z of [-1, 1]) b.box(x * (w / 2 - 0.9), 0, z * (d / 2 - 0.9), 2.6, h + 2.4, 2.6, '#aaa59b')
    b.roof(s, h, '#b9b4ab')
  },
}

/** Shared materials: one per front, and `plain` */
export function useFronts() {
  const pictures = useTexture(FRONTS.map(frontUrl))
  return useMemo(() => {
    const out = { plain: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }) }
    FRONTS.forEach((name, i) => {
      const map = pictures[i]
      map.colorSpace = THREE.SRGBColorSpace
      map.wrapS = map.wrapT = THREE.RepeatWrapping
      map.anisotropy = 8
      map.needsUpdate = true
      out[name] = new THREE.MeshStandardMaterial({ map, roughness: name === 'glass' ? 0.35 : 0.8 })
      // sunnier than the drawings; the glass picks up the blue of the sky
      if (name === 'glass') out[name].color.setRGB(1.5, 1.62, 1.75)
      else out[name].color.setScalar(1.35)
    })
    return out
  }, [pictures])
}

/** One kind of building as a list of { name, geometry }: name = a front, or 'plain'. make = its recipe, for kinds of another place */
export function buildKind(kind, { w, d, roof } = KIT[kind], make = MAKE[kind]) {
  const b = new Builder()
  make(b, w, d, roof)
  return [...b.geos].map(([name, list]) => {
    const geometry = mergeGeometries(list, false)
    list.forEach((g) => g.dispose())
    return { name, geometry }
  })
}
