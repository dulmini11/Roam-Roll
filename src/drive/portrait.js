import * as THREE from 'three'

const LAYER = 7 // only used while a portrait is taken
const camera = new THREE.PerspectiveCamera(15.5, 2, 0.1, 100)
camera.layers.set(LAYER)

// evens out the light, so a car photographed at night is as easy to see as one in the sun
function brighten(px) {
  let sum = 0
  let n = 0
  for (let i = 0; i < px.length; i += 16)
    if (px[i + 3] > 200) {
      sum += px[i] * 0.3 + px[i + 1] * 0.59 + px[i + 2] * 0.11
      n++
    }
  const gain = n ? Math.min(2.6, Math.max(1, 92 / (sum / n + 1))) : 1
  if (gain > 1.05)
    for (let i = 0; i < px.length; i++) {
      if (i % 4 === 3) continue
      const v = (px[i] / 255) * gain // keeps the blacks black; only the brightest parts are eased off
      px[i] = 255 * (v < 0.7 ? v : 1 - 0.3 * Math.exp((0.7 - v) / 0.3))
    }
}

/**
 * A cut-out picture (data URL) of a car as it stands on the track, with its own paint and number.
 * `car` = its model, `group` = the group that holds its place and heading, `S` = scene units to a metre.
 * `effects`: the scene is drawn through an effects pass. The picture is drawn the same way as the scene,
 * because any other way needs new shaders and would freeze the game for a moment.
 */
export function takePortrait({ gl, scene, size }, car, group, S, effects) {
  const w = Math.floor(Math.min(560, size.width)) // whole pixels: a zoomed page has a width like 542.4
  const h = Math.floor(Math.min(w * 0.5, size.height))
  const at = group.getWorldPosition(new THREE.Vector3())
  const y = group.rotation.y
  const spot = (ahead, side, up) => new THREE.Vector3(at.x + (Math.sin(y) * ahead + Math.cos(y) * side) * S, at.y + up * S, at.z + (Math.cos(y) * ahead - Math.sin(y) * side) * S)
  camera.aspect = w / h
  camera.near = S
  camera.far = 40 * S
  camera.updateProjectionMatrix()
  camera.position.copy(spot(6.4, 6, 2.5))
  camera.lookAt(spot(0, 0, 0.52))

  const marked = []
  const mark = (o) => (o.layers.enable(LAYER), marked.push(o))
  car.traverse((o) => o.isMesh && mark(o))
  scene.traverse((o) => o.isLight && mark(o))
  const before = { background: scene.background, color: gl.getClearColor(new THREE.Color()), alpha: gl.getClearAlpha(), target: gl.getRenderTarget(), shadows: gl.shadowMap.autoUpdate }
  scene.background = null
  gl.shadowMap.autoUpdate = false
  gl.setClearColor(0x000000, 0)

  const canvas = document.createElement('canvas')
  let ctx
  if (effects) {
    canvas.width = w
    canvas.height = h
    ctx = canvas.getContext('2d')
    const target = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4 })
    gl.setRenderTarget(target)
    gl.clear()
    gl.render(scene, camera)
    const raw = new Uint16Array(w * h * 4)
    gl.readRenderTargetPixels(target, 0, 0, w, h, raw)
    const image = ctx.createImageData(w, h)
    for (let row = 0; row < h; row++)
      for (let i = 0; i < w * 4; i++) {
        const v = Math.max(0, THREE.DataUtils.fromHalfFloat(raw[(h - 1 - row) * w * 4 + i]))
        // rows are upside down, and the light values still need to be made ready for a screen
        image.data[row * w * 4 + i] = 255 * (i % 4 === 3 ? Math.min(1, v) : Math.pow(v / (v + 0.6) * 1.25, 1 / 2.2))
      }
    ctx.putImageData(image, 0, 0)
    target.dispose()
  } else {
    // drawn into a corner of the game's own canvas and copied at once; the next frame covers it again
    const ratio = gl.getPixelRatio()
    canvas.width = Math.floor(w * ratio)
    canvas.height = Math.floor(h * ratio)
    ctx = canvas.getContext('2d')
    gl.setRenderTarget(null)
    gl.setViewport(0, 0, w, h)
    gl.clear()
    gl.render(scene, camera)
    ctx.drawImage(gl.domElement, 0, gl.domElement.height - canvas.height, canvas.width, canvas.height, 0, 0, canvas.width, canvas.height)
    gl.setViewport(0, 0, size.width, size.height)
  }
  gl.setRenderTarget(before.target)
  gl.setClearColor(before.color, before.alpha)
  gl.shadowMap.autoUpdate = before.shadows
  scene.background = before.background
  marked.forEach((o) => o.layers.disable(LAYER))

  const image = ctx.getImageData(0, 0, canvas.width, canvas.height)
  brighten(image.data)
  ctx.putImageData(image, 0, 0)
  return canvas.toDataURL('image/webp', 0.9)
}
