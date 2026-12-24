import * as THREE from 'three'

const wait = (ms) => new Promise((r) => setTimeout(r, ms))

/**
 * Gets a model ready for the graphics card before it's first shown, so the page doesn't freeze:
 * textures go up a few at a time and the shaders are built in the background.
 * `alive()` false = the player has moved on, stop early.
 */
export async function warmUp(gl, scene, camera, model, alive) {
  // the reflections decide which shaders are needed, so they have to be there first
  for (let i = 0; !scene.environment && i < 60 && alive(); i++) await wait(16)

  const textures = new Set()
  model.traverse((o) => {
    for (const m of [o.material ?? []].flat()) for (const v of Object.values(m)) if (v?.isTexture) textures.add(v)
  })
  let start = performance.now()
  for (const t of textures) {
    if (!alive()) return
    gl.initTexture(t)
    if (performance.now() - start > 12) {
      await wait(0)
      start = performance.now()
    }
  }

  // once for the screen, once for mirrors (drawn to a texture, which uses other shaders)
  const mirror = new THREE.WebGLRenderTarget(4, 4)
  const target = gl.getRenderTarget()
  gl.setRenderTarget(mirror)
  gl.compile(model, camera, scene)
  gl.setRenderTarget(null)
  gl.compile(model, camera, scene)
  gl.setRenderTarget(target)
  mirror.dispose()

  const limit = performance.now() + 15000
  while (alive() && performance.now() < limit && !gl.info.programs.every((p) => p.isReady())) await wait(30)
}
