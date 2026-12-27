// Live numbers from the car for the screen: a plain shared object, so reading it every frame
// doesn't re-render React. `race` is the running race (see race.js),
// `map` = { path, car } for the track map, `gas` = accelerator held; set `go` to the number
// of the chosen mode to start it, `restart` to begin the race again, or `choose` to go back to the choice.
export const telemetry = { kmh: 0, ratio: 0, drifting: false, reverse: false, gear: 'N', rpm: 0.9, race: null, map: null, gas: false, go: null, restart: false, choose: false }
