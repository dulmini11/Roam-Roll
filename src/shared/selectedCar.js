import { CARS } from './cars'

// The player's chosen car, remembered in this browser (falls back to the first car)
const KEY = 'roam-roll-car'

export function getSelectedCarId() {
  try {
    const id = localStorage.getItem(KEY)
    if (CARS.some((c) => c.id === id)) return id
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
