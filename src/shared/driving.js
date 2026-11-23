/*
 * Driving numbers for each car, worked out from its Garage specs and stats plus how its class feels:
 *   Hyper  — fastest, but the tail steps out (slidey)
 *   Super  — quick and balanced
 *   Race   — glued to the road, brakes hardest (grippy)
 *   Street — slower, forgiving (easy)
 * Any car can fine-tune a value with `drive: { grip: 1.1, ... }` in cars.js.
 */

// the tracks are game-sized, so real speeds are scaled down to feel right on them
export const GAME_SPEED = 0.5

const CLASS_FEEL = {
  Hyper: { grip: 0.92, drift: 0.34, brake: 24, mass: 1400 },
  Super: { grip: 1.0, drift: 0.24, brake: 25, mass: 1450 },
  Race: { grip: 1.18, drift: 0.12, brake: 30, mass: 1250 },
  Street: { grip: 0.96, drift: 0.2, brake: 21, mass: 1550 },
}

const clamp = (v, a, b) => Math.min(b, Math.max(a, v))

/**
 * maxSpeed (m/s, game scale) · accel (m/s²) · brake (m/s²) · grip (sideways hold, ~0.8–1.4)
 * steer (turn rate, rad/s) · drift (0–1, how easily the back slides) · mass (kg, for bumps) · feel (label)
 */
export function driveSpecs(car) {
  const feel = CLASS_FEEL[car.class] ?? CLASS_FEEL.Super
  const { top, power, sprint } = car.specs
  const { handling } = car.stats
  const d = {
    maxSpeed: (top / 3.6) * GAME_SPEED,
    accel: ((100 / 3.6) / sprint) * GAME_SPEED * 1.6,
    brake: feel.brake * GAME_SPEED * 1.6,
    grip: +(feel.grip * (0.75 + (handling / 100) * 0.35)).toFixed(3),
    steer: +(1.5 + (handling / 100) * 0.9).toFixed(3),
    drift: +clamp(feel.drift + (power / 1000) * 0.12 - (handling - 88) / 120, 0.05, 0.65).toFixed(3),
    mass: feel.mass,
    ...car.drive,
  }
  d.feel = d.drift >= 0.36 ? 'Slidey' : d.grip >= 1.15 && d.drift <= 0.18 ? 'Grippy' : car.class === 'Street' ? 'Easy' : 'Balanced'
  return d
}
