// The player's best result in each location, remembered in this browser
const KEY = 'roam-roll-scores'

function readScores() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || {}
  } catch {
    return {}
  }
}

/** { score, stars, time, bestLap } or null */
export const getBest = (locationId) => readScores()[locationId] ?? null

/** Keeps the result if it's the best score so far. Returns { best, isNew } */
export function saveResult(locationId, { score, stars, time, bestLap }) {
  const all = readScores()
  const old = all[locationId]
  if (old && old.score >= score) return { best: old, isNew: false }
  all[locationId] = { score, stars, time, bestLap }
  try {
    localStorage.setItem(KEY, JSON.stringify(all))
  } catch {
    /* storage blocked: the score just won't be remembered */
  }
  return { best: all[locationId], isNew: true }
}
