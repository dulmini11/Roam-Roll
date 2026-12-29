import { useGLTF, useTexture } from '@react-three/drei'

/*
 * Each location's world and its drive.js (road and barriers) are their own chunks, downloaded only when needed.
 * `models` and `pictures` = its files, so they can be fetched ahead. The Island and Downtown ask for theirs
 * themselves as soon as their code is there. A missing file here only means it loads a little later.
 */
const night = (name) => `/models/night/${name}`
export const WORLDS = {
  village: {
    world: () => import('../world/Village'),
    drive: () => import('../world/drive'),
    models: ['house', 'cottage', 'wooden', 'medieval_lite', 'well'].map((n) => `/models/village/${n}.glb`),
  },
  island: { world: () => import('../island/Island'), drive: () => import('../island/drive') },
  town: { world: () => import('../town/Town'), drive: () => import('../town/drive') },
  night: {
    world: () => import('../night/NightCity'),
    drive: () => import('../night/drive'),
    models: [night('tower.glb'), night('watching.glb')],
    pictures: ['popsicle', 'tea', 'code', 'immersive', 'react', 'burger', 'drink', 'beauty'].map((n) => night(`ads/${n}.jpg`)),
    more: async () => useTexture.preload((await import('../night/RealBuildings')).FILES),
  },
  mini: { world: () => import('../mini/MiniRaceway'), drive: () => import('../mini/drive'), models: ['/models/mini/wheel.glb'] },
  miami: {
    world: () => import('../miami/Miami'),
    drive: () => import('../miami/drive'),
    models: ['/models/miami/city.glb'],
    pictures: ['/models/town/pavement.jpg'],
  },
}

const asked = new Set()
/** Fetches a location while the player is still in the garage, so it opens sooner */
export async function preloadWorld(name) {
  const w = WORLDS[name]
  if (!w || asked.has(name)) return
  asked.add(name)
  w.models?.forEach((url) => useGLTF.preload(url))
  w.pictures?.forEach((url) => useTexture.preload(url))
  try {
    await Promise.all([import('./Game'), import('../drive/TrackDrive'), w.world(), w.drive(), w.more?.()])
  } catch {
    asked.delete(name) // offline for a moment: the loading screen fetches it again
  }
}
