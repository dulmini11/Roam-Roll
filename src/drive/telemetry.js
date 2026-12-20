// Live numbers from the car for the on-screen meter: a plain shared object, so reading it
// every frame doesn't re-render React
export const telemetry = { kmh: 0, ratio: 0, drifting: false, reverse: false }
