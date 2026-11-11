// Cars shown on the landing page (and later, the drivable cars)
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
]
