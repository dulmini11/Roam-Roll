// Cars shown in the landing page Garage (and later, the drivable cars).
// `heavy` marks very large files so the page can warn before loading.
// `hide` lists extra parts inside a file (floors, stands) that aren't the car.
export const CARS = [
  {
    id: 'p1',
    name: 'Violet Fang',
    model: '/models/p1.glb',
    glow: '#8b5cf6',
    // tone the paint down: darken = brightness (1 = original), desaturate = 0..1 toward grey
    paint: { darken: 0.6, desaturate: 0.35 },
    blurb: 'A low hybrid hypercar that hugs every corner.',
    stats: { speed: 92, accel: 95, handling: 88 },
  },
  {
    id: '720s',
    name: 'Midnight Edge',
    model: '/models/720s.glb',
    glow: '#ff2e4d',
    blurb: 'Sharp, light and wild on the straights.',
    stats: { speed: 95, accel: 90, handling: 84 },
  },
  {
    id: 'stock-racer',
    name: 'Stock Racer',
    model: '/models/cars/stock_racer.glb',
    glow: '#f59e0b',
    blurb: 'A loud oval-track brawler built for bumping and drafting.',
    stats: { speed: 90, accel: 84, handling: 78 },
  },
  {
    id: 'open-top',
    name: 'Open Sky',
    model: '/models/cars/open_top.glb',
    glow: '#ef4444',
    blurb: 'Mid-engine convertible — roof down, wind in your hair.',
    stats: { speed: 88, accel: 89, handling: 90 },
  },
  {
    id: 'wedge',
    name: 'Thunder Wedge',
    model: '/models/cars/wedge.glb',
    glow: '#22c55e',
    blurb: 'A sharp V12 wedge that roars through every tunnel.',
    stats: { speed: 96, accel: 93, handling: 82 },
  },
  {
    id: 'storm',
    name: 'Storm Blade',
    model: '/models/cars/storm.glb',
    glow: '#06b6d4',
    blurb: 'Hybrid super-wedge with brutal launch and razor lines.',
    stats: { speed: 98, accel: 97, handling: 86 },
  },
  {
    id: 'street',
    name: 'Street Phantom',
    model: '/models/cars/street.glb',
    glow: '#ec4899',
    heavy: true,
    // this file also contains a floor plane and a display stand — hide them
    hide: ['Object_174', 'Object_59', 'Object_60'],
    blurb: 'Tuned street coupe, sideways on every bend.',
    stats: { speed: 89, accel: 91, handling: 94 },
  },
]
