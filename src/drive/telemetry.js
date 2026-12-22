// Live numbers from the car for the screen: a plain shared object, so reading it every frame
// doesn't re-render React. `race` is the running race (see race.js); set `go` to the number
// of the chosen mode to start it, `restart` to begin the race again, or `choose` to go back to the choice.
export const telemetry = { kmh: 0, ratio: 0, drifting: false, reverse: false, race: null, go: null, restart: false, choose: false }
