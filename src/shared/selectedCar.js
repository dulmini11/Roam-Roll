import { CARS } from './cars'
import { isCarOpen } from './carLocks'

// The player's chosen car, remembered in this browser (falls back to the first car if it's still locked)
const KEY = 'roam-roll-car'

export function getSelectedCarId() {
  try {
    const id = localStorage.getItem(KEY)
    if (CARS.some((c) => c.id === id && isCarOpen(c))) return id
  } catch {
    /* storage blocked: use the default */
  }
  return CARS[0].id
}

export function setSelectedCarId(id) {
  try {
    localStorage.setItem(KEY, id)
  } catch {
    /* storage blocked: the choice just won't be remembered */
  }
}

// Each car's chosen paint colour (hex), or null for its original colour
const PAINT_KEY = 'roam-roll-paint'

function readPaints() {
  try {
    return JSON.parse(localStorage.getItem(PAINT_KEY)) || {}
  } catch {
    return {}
  }
}

export function getCarColor(id) {
  return readPaints()[id] ?? null
}

export function setCarColor(id, color) {
  try {
    const all = readPaints()
    if (color) all[id] = color
    else delete all[id]
    localStorage.setItem(PAINT_KEY, JSON.stringify(all))
  } catch {
    /* storage blocked: the colour just won't be remembered */
  }
}

// Each car's racing number (1–99) shown as door stickers, or null for none
const NUMBER_KEY = 'roam-roll-number'

function readNumbers() {
  try {
    return JSON.parse(localStorage.getItem(NUMBER_KEY)) || {}
  } catch {
    return {}
  }
}

export function getCarNumber(id) {
  return readNumbers()[id] ?? null
}

export function setCarNumber(id, n) {
  try {
    const all = readNumbers()
    if (n == null) delete all[id]
    else all[id] = n
    localStorage.setItem(NUMBER_KEY, JSON.stringify(all))
  } catch {
    /* storage blocked: the number just won't be remembered */
  }
}
