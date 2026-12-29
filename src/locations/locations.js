import { getBest } from '../shared/scores'

// All locations. Only `available` ones can be played; the rest show as "coming soon".
// `world` picks the 3D world, `view` sets the starting camera and sky colour.
export const LOCATIONS = [
  {
    id: 'village',
    number: '01',
    name: 'Maple Village',
    tagline: 'Autumn trees, a quiet lake and one long looping road.',
    tags: ['Loop track', 'Lake', 'Day'],
    available: true,
    art: 'village',
    world: 'village',
    view: { camera: [90, 75, 110], far: 1000, sky: '#bfe3f0' },
  },
  {
    id: 'mini',
    number: '02',
    name: 'Mini Raceway',
    tagline: 'A slot-car track with glowing blue edges, flyovers, an underpass and a spiral round a giant wheel.',
    tags: ['Slot track', 'Tabletop', 'Night'],
    available: true,
    art: 'mini',
    world: 'mini',
    glow: true, // drawn with shared/Glow
    // camera stays inside the room
    view: {
      camera: [-112, 122, 268],
      far: 1800,
      sky: '#05070a',
    },
  },
  {
    id: 'island',
    number: '03',
    name: 'Island Circuit',
    tagline: 'A winding race circuit on a forested island, with sandy cliffs, the sea and hot-air balloons.',
    tags: ['Race circuit', 'Island', 'Sunny'],
    available: true,
    art: 'island',
    world: 'island',
    view: { camera: [140, 260, 380], far: 2500, sky: '#8fd3f5' },
  },
  {
    id: 'town',
    needs: ['island'], // locations to pass first
    number: '04',
    name: 'Downtown Speedway',
    tagline: 'A big oval and a twisty infield in one lap, right in the middle of a busy town.',
    tags: ['Roval', 'Town', 'Day'],
    available: true,
    art: 'town',
    world: 'town',
    // camera stays inside the town
    view: {
      camera: [180, 170, 300],
      far: 1600,
      sky: '#b7d7ea',
    },
  },
  {
    id: 'night',
    needs: ['town'], // locations to pass first
    number: '05',
    name: 'Neon Nights',
    tagline: 'A night street race through a glowing city — tight corners, walls and neon everywhere.',
    tags: ['Street circuit', 'City', 'Night'],
    available: true,
    art: 'night',
    world: 'night',
    glow: true,
    view: {
      camera: [130, 24, 144],
      far: 1600,
      sky: '#060a17',
    },
  },
  {
    id: 'miami',
    needs: ['night'], // locations to pass first
    number: '06',
    name: 'Ocean Avenue',
    tagline: 'A long, fast lap past palm trees, art-deco shops and glass towers, over two bridges by the sea.',
    tags: ['Street circuit', 'Seaside city', 'Sunny'],
    available: true,
    art: 'miami',
    world: 'miami',
    view: {
      camera: [162, 62, -650],
      far: 6000,
      sky: '#a8d4ee',
    },
  },
  {
    id: 'canyon',
    number: '07',
    name: 'Red Canyon',
    tagline: 'Dusty switchbacks between giant red rocks.',
    tags: ['Off-road', 'Sunset'],
    available: false,
    art: 'canyon',
  },
  {
    id: 'snow-pass',
    number: '08',
    name: 'Frost Pass',
    tagline: 'Icy mountain bends where every turn is a drift.',
    tags: ['Mountain', 'Snow'],
    available: false,
    art: 'snow',
  },
]

const passed = (id) => !!getBest(id)
// dev only: ?demo films any location, ?open lets you drive any location
const unlocked = import.meta.env.DEV && /[?&](demo|open)\b/.test(window.location.search)

/** Can the player drive here? Built, and every location it needs is passed (one already passed stays open) */
export const isOpen = (l) => l.available && (unlocked || passed(l.id) || (l.needs ?? []).every(passed))

/** What a closed card says: "Pass Maple Village and Mini Raceway to open" */
export function lockText(l) {
  if (!l.available) return 'Coming soon'
  const left = l.needs.filter((id) => !passed(id)).map((id) => LOCATIONS.find((x) => x.id === id).name)
  return `Pass ${left.join(' and ')} to open`
}

/** The open location a player is on the way to, or undefined */
export const openLocation = (id) => LOCATIONS.find((l) => l.id === id && isOpen(l))
