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
    view: { camera: [90, 75, 110], maxDistance: 260, far: 1000, sky: '#bfe3f0' },
  },
  {
    id: 'island',
    number: '02',
    name: 'Island Circuit',
    tagline: 'A winding race circuit on a forested island, with sandy cliffs, the sea and hot-air balloons.',
    tags: ['Race circuit', 'Island', 'Sunny'],
    available: true,
    art: 'island',
    world: 'island',
    view: { camera: [140, 260, 380], maxDistance: 750, far: 2500, sky: '#8fd3f5' },
  },
  {
    id: 'canyon',
    number: '03',
    name: 'Red Canyon',
    tagline: 'Dusty switchbacks between giant red rocks.',
    tags: ['Off-road', 'Sunset'],
    available: false,
    art: 'canyon',
  },
  {
    id: 'snow-pass',
    number: '04',
    name: 'Frost Pass',
    tagline: 'Icy mountain bends where every turn is a drift.',
    tags: ['Mountain', 'Snow'],
    available: false,
    art: 'snow',
  },
]
