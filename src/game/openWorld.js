import * as THREE from 'three'
import { useProgress } from '@react-three/drei'
import { prepareSound } from '../drive/sound'
import { CARS } from '../shared/cars'
import { getSelectedCarId } from '../shared/selectedCar'
import { isPending } from '../shared/Pending'
import { shadersReady, startShaders, startShadowShaders, uploadTextures } from '../shared/warmUp'

const wait = (ms) => new Promise((r) => setTimeout(r, ms))

function countObjects(scene) {
  let n = 0
  scene.traverse(() => n++)
  return n
}

// Draws the whole world once, even what's behind the camera, so every model is already on the graphics
// card. Otherwise each one causes a short freeze the first time it's driven past.
function drawEverything({ gl, scene, advance }) {
  const culled = []
  scene.traverse((o) => {
    if (o.frustumCulled) {
      o.frustumCulled = false
      culled.push(o)
    }
  })
  gl.shadowMap.needsUpdate = true // a shadow frame also brings back copies hidden by InstancedParts
  advance(0.016)
  // reading a pixel waits for the graphics card to really finish, while the loading screen still shows
  const ctx = gl.getContext()
  ctx.readPixels(0, 0, 1, 1, ctx.RGBA, ctx.UNSIGNED_BYTE, new Uint8Array(4))
  for (const o of culled) o.frustumCulled = true
}

/**
 * Gets a location ready behind the loading screen. Nothing is drawn meanwhile (see `frameloop` in Game):
 * drawing would build the shaders one by one with the page frozen, instead of all together in the background.
 * getState() = the canvas state once it exists · isReady() = the world is mounted · alive() false = the player left
 * onStep(share) = how much is done, 0 to 1, for the loading bar
 */
export async function prepareWorld({ getState, isReady, alive, onStep }) {
  // wait until everything has arrived: no downloads, no part still waiting, nothing new in the scene
  let last = -1
  let same = 0
  while (alive() && same < 3) {
    await wait(80)
    const { active, progress, total } = useProgress.getState()
    const ready = isReady()
    if (total) onStep((progress / 100) * (ready ? 0.7 : 0.55))
    const busy = !ready || active || isPending()
    const n = busy ? -1 : countObjects(getState().scene)
    same = !busy && n === last ? same + 1 : 0
    last = n
  }
  if (!alive()) return
  onStep(0.72)
  await wait(30) // lets the bar move before the busy part
  const { gl, scene, camera } = getState()
  // glow effects turn the renderer's own tone mapping off and draw the world into a texture first
  startShaders(gl, scene, camera, scene, gl.toneMapping === THREE.NoToneMapping)
  startShadowShaders(gl, scene, camera)
  await uploadTextures(gl, scene, alive, (k) => onStep(0.72 + k * 0.1))
  await shadersReady(gl, alive, (k) => onStep(0.82 + k * 0.12))
  await prepareSound(CARS.find((c) => c.id === getSelectedCarId()).class)
  if (!alive()) return
  onStep(0.96)
  await wait(30)
  drawEverything(getState())
  onStep(1)
  await wait(220) // the bar reaches its end before the screen fades
}
