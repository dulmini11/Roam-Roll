// All locations. Only `available` ones can be played; the rest show as "coming soon".
export const LOCATIONS = [
  {
    id: 'village',
    number: '01',
    name: 'Maple Village',
    tagline: 'Autumn trees, a quiet lake and one long looping road.',
    tags: ['Loop track', 'Lake', 'Day'],
    available: true,
    art: 'village',
  },
  {
    id: 'neon-city',
    number: '02',
    name: 'Neon City',
    tagline: 'Wet streets, tall towers and lights that never sleep.',
    tags: ['City', 'Night'],
    available: false,
    art: 'city',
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
