// Loading videos. Fetching one early (in the garage) lets it play the moment the loading screen
// opens, instead of queueing behind the location's own files.
const ready = {} // world → address of the downloaded video
const asked = new Set()

export const clipUrl = (world) => ready[world] ?? `/clips/${world}.webm`

export async function preloadClip(world) {
  if (asked.has(world)) return
  asked.add(world)
  try {
    const res = await fetch(`/clips/${world}.webm`)
    if (!res.ok) throw new Error(res.status)
    ready[world] = URL.createObjectURL(await res.blob())
  } catch {
    asked.delete(world) // the loading screen then loads it itself
  }
}
