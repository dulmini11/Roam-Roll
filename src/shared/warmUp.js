import * as THREE from 'three'

const wait = (ms) => new Promise((r) => setTimeout(r, ms))

/** Sends every texture of the model to the graphics card, a few at a time so the page doesn't freeze */
export async function uploadTextures(gl, model, alive, onStep) {
  const textures = new Set()
  model.traverse((o) => {
    for (const m of [o.material ?? []].flat()) for (const v of Object.values(m)) if (v?.isTexture) textures.add(v)
  })
  let start = performance.now()
  let sent = 0
  for (const t of textures) {
    if (!alive()) return
    gl.initTexture(t)
    sent++
    if (performance.now() - start > 12) {
      onStep?.(sent / textures.size)
      await wait(0)
      start = performance.now()
    }
  }
}

/** Resolves once every shader started so far is built (the browser builds them side by side in the background) */
export async function shadersReady(gl, alive, onStep, limit = 15000) {
  const end = performance.now() + limit
  while (alive() && performance.now() < end) {
    const all = gl.info.programs
    const built = all.filter((p) => p.isReady()).length
    if (built === all.length) return
    onStep?.(built / all.length)
    await wait(30)
  }
}

/**
 * Starts building the model's shaders without waiting for them.
 * offscreen = as drawn into a texture (mirrors, glow effects), which needs different shaders.
 */
export function startShaders(gl, scene, camera, model, offscreen) {
  const target = gl.getRenderTarget()
  const small = offscreen ? new THREE.WebGLRenderTarget(4, 4) : null
  gl.setRenderTarget(small)
  gl.compile(model, camera, scene)
  gl.setRenderTarget(target)
  small?.dispose()
}

/** The same for the shaders that draw shadows: every object briefly wears the material three.js uses for its shadow */
export function startShadowShaders(gl, scene, camera) {
  const own = new Map()
  const depth = new Map()
  scene.traverse((o) => {
    if (!o.isMesh || !o.castShadow || Array.isArray(o.material)) return
    const m = o.material
    const cut = m.alphaTest > 0 // leaves and fences: the holes have to stay open in the shadow
    const key = cut ? m : 'solid'
    if (!depth.has(key)) depth.set(key, new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: cut ? m.map : null, alphaMap: cut ? m.alphaMap : null, alphaTest: cut ? m.alphaTest : 0 }))
    own.set(o, m)
    o.material = depth.get(key)
  })
  const { fog } = scene
  scene.fog = null
  try {
    startShaders(gl, scene, camera, scene, true)
  } finally {
    scene.fog = fog
    for (const [o, m] of own) o.material = m
  }
  return own.size
}

/**
 * Gets a model ready for the graphics card before it's first shown, so the page doesn't freeze:
 * textures go up a few at a time and the shaders are built in the background.
 * `alive()` false = the player has moved on, stop early.
 */
export async function warmUp(gl, scene, camera, model, alive) {
  // the reflections decide which shaders are needed, so they have to be there first
  for (let i = 0; !scene.environment && i < 60 && alive(); i++) await wait(16)
  await uploadTextures(gl, model, alive)
  if (!alive()) return
  startShaders(gl, scene, camera, model, true)
  startShaders(gl, scene, camera, model, false)
  await shadersReady(gl, alive)
}
