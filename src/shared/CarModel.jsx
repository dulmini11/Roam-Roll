import { useEffect, useLayoutEffect, useMemo } from 'react'
import { useThree } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { DecalGeometry } from 'three/examples/jsm/geometries/DecalGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { CARS } from './cars'
import { warmUp } from './warmUp'
import { cutWheels } from './wheels'
import { mergeCar } from './mergeCar'

/**
 * Copies a material and tones its colour (including texture colour) in the shader:
 * desaturate 0..1 pulls toward grey, darken multiplies brightness (1 = unchanged).
 */
function tonePaint(material, { darken = 1, desaturate = 0 }) {
  const m = material.clone()
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uDarken = { value: darken }
    shader.uniforms.uDesat = { value: desaturate }
    shader.fragmentShader = 'uniform float uDarken;\nuniform float uDesat;\n' + shader.fragmentShader.replace(
      '#include <map_fragment>',
      `#include <map_fragment>
      float lum = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11));
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(lum), uDesat) * uDarken;`
    )
  }
  m.customProgramCacheKey = () => `paint-${darken}-${desaturate}`
  return m
}

/**
 * Copies a body-paint material so its colour can be changed live (no shader rebuild):
 * uniforms.uOn 0 = the model's own colour, 1 = painted with uniforms.uPaint.
 * Textured liveries keep their light/dark detail in the new colour.
 */
function paintable(material, tone) {
  const m = material.clone()
  const uniforms = { uPaint: { value: new THREE.Color('#ffffff') }, uOn: { value: 0 } }
  const textured = m.map ? 1 : 0
  const darken = tone?.darken ?? 1
  const desat = tone?.desaturate ?? 0
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms)
    shader.fragmentShader = 'uniform vec3 uPaint;\nuniform float uOn;\n' + shader.fragmentShader.replace(
      '#include <map_fragment>',
      `#include <map_fragment>
      float lum = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11));
      vec3 own = mix(diffuseColor.rgb, vec3(lum), ${desat.toFixed(3)}) * ${darken.toFixed(3)};
      vec3 painted = uPaint * ${textured ? 'clamp(lum * 1.6, 0.18, 1.15)' : '1.0'};
      diffuseColor.rgb = mix(own, painted, uOn);`
    )
  }
  m.customProgramCacheKey = () => `paintable-${textured}-${darken}-${desat}`
  m.userData.paint = uniforms
  return m
}

// round racing-number sticker: white disc, dark ring, bold black number
function drawNumber(canvas, n) {
  const ctx = canvas.getContext('2d')
  const S = canvas.width
  ctx.clearRect(0, 0, S, S)
  ctx.beginPath()
  ctx.arc(S / 2, S / 2, S * 0.47, 0, Math.PI * 2)
  ctx.fillStyle = '#f7f7f4'
  ctx.fill()
  ctx.lineWidth = S * 0.035
  ctx.strokeStyle = '#111114'
  ctx.stroke()
  ctx.fillStyle = '#111114'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  const text = String(n)
  ctx.font = `800 ${text.length > 1 ? S * 0.46 : S * 0.56}px Unbounded, "Arial Black", sans-serif`
  ctx.fillText(text, S / 2, S * 0.53)
}

function isShown(o, root) {
  for (let p = o; p && p !== root; p = p.parent) if (!p.visible) return false
  return true
}

/**
 * Number stickers on both sides: a ray from each side finds the body panel at door height
 * (`along` moves it toward the nose (+) or tail (−), as a share of the car's length),
 * and a decal is projected onto it so it follows the panel's curve. Built once per car.
 */
function buildDecals(wrap, length, along = 0) {
  wrap.updateWorldMatrix(true, true)
  const toLocal = wrap.matrixWorld.clone().invert()
  const meshes = []
  const box = new THREE.Box3()
  const m = new THREE.Matrix4()
  wrap.traverse((o) => {
    if (!o.isMesh || !isShown(o, wrap) || o.userData.isDecal) return
    const mat = Array.isArray(o.material) ? o.material[0] : o.material
    if (mat && mat.transparent && mat.opacity < 0.9) return // skip glass
    meshes.push(o)
    o.geometry.computeBoundingBox()
    box.union(o.geometry.boundingBox.clone().applyMatrix4(m.multiplyMatrices(toLocal, o.matrixWorld)))
  })
  if (!meshes.length) return null
  const height = box.max.y - box.min.y
  const scale = new THREE.Vector3().setFromMatrixScale(wrap.matrixWorld).x
  const size = length * 0.12 * scale
  const ray = new THREE.Raycaster()
  const helper = new THREE.Object3D()
  const geos = []
  for (const side of [1, -1]) {
    const origin = wrap.localToWorld(new THREE.Vector3(along * length, box.min.y + height * 0.46, side * (box.max.z + 2)))
    const dir = new THREE.Vector3(0, 0, -side).transformDirection(wrap.matrixWorld)
    ray.set(origin, dir)
    const hit = ray.intersectObjects(meshes, false)[0]
    if (!hit?.face) continue
    const normal = hit.face.normal.clone().transformDirection(hit.object.matrixWorld)
    helper.position.copy(hit.point)
    helper.lookAt(hit.point.clone().add(normal))
    const g = new DecalGeometry(hit.object, hit.point, helper.rotation.clone(), new THREE.Vector3(size, size, size * 1.4))
    if (g.attributes.position.count) geos.push(g.applyMatrix4(toLocal))
  }
  if (!geos.length) return null
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 256
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 8
  const material = new THREE.MeshStandardMaterial({
    map: texture,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    roughness: 0.35,
  })
  const mesh = new THREE.Mesh(geos.length > 1 ? mergeGeometries(geos) : geos[0], material)
  mesh.userData.isDecal = true
  mesh.renderOrder = 2
  wrap.add(mesh)
  return { mesh, canvas, texture }
}

// bounding box of the visible meshes only
function visibleBox(root) {
  root.updateMatrixWorld(true)
  const box = new THREE.Box3()
  root.traverse((o) => {
    if (!o.isMesh) return
    for (let p = o; p; p = p.parent) if (!p.visible) return
    box.union(new THREE.Box3().setFromObject(o))
  })
  return box
}

/**
 * Loads a car .glb and normalises it: length along X, sitting on y = 0,
 * centred, and scaled to `length` metres — so any model drops in the same way.
 * `wheels` = the car's id gives it turning wheels (see wheels.js; `flip` if its nose points the other way).
 * `merge` joins its pieces, which costs a moment now and makes driving smoother.
 * With `onReady` it stays hidden until the graphics card has everything, then calls onReady().
 */
export default function CarModel({ url, length = 4.6, paint, hide, body, color, number = null, numberAt = 0, wheels, flip, merge, onReady, ...props }) {
  const { scene } = useGLTF(url)

  const model = useMemo(() => {
    const car = scene.clone(true)
    const wrap = new THREE.Group()
    wrap.add(car)

    // Some files ship extras that aren't the car (floor planes, display stands): hide the
    // parts listed for that car in cars.js so they don't spoil sizing
    if (hide?.length) car.traverse((o) => o.isMesh && hide.includes(o.name) && (o.visible = false))

    let box = visibleBox(wrap)
    let size = box.getSize(new THREE.Vector3())
    if (size.z > size.x) {
      car.rotation.y = Math.PI / 2
      box = visibleBox(wrap)
      size = box.getSize(new THREE.Vector3())
    }

    car.scale.multiplyScalar(length / Math.max(size.x, size.z))
    box = visibleBox(wrap)
    const center = box.getCenter(new THREE.Vector3())
    car.position.set(-center.x, -box.min.y, -center.z)

    // parts that share a material keep sharing its painted copy
    const copies = new Map()
    const once = (m, make) => copies.get(m) ?? (copies.set(m, make(m, paint)), copies.get(m))
    car.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true
        o.receiveShadow = true
        // body panels (named in cars.js) can be repainted; everything else keeps its look
        if (body && o.material && !Array.isArray(o.material) && new RegExp(body, 'i').test(o.material.name)) o.material = once(o.material, paintable)
        else if (paint && o.material) o.material = once(o.material, tonePaint)
        // "transmission" glass re-draws the whole scene every frame; plain see-through glass looks
        // nearly the same and is far cheaper
        for (const m of [o.material].flat()) {
          if (m?.transmission > 0) {
            m.transmission = 0
            m.transparent = true
            m.opacity = Math.min(m.opacity, 0.35)
            m.depthWrite = false
            m.needsUpdate = true
          }
        }
      }
    })
    if (wheels) cutWheels(wrap, wheels, length, flip, body)
    if (merge) wrap.userData.made = mergeCar(wrap)
    return wrap
  }, [scene, length, paint, hide, body, wheels, flip, merge])

  useEffect(() => () => model.userData.made?.forEach((g) => g.dispose()), [model])

  // repaint live: just update the body materials' colour, no reload
  useLayoutEffect(() => {
    model.traverse((o) => {
      const u = o.isMesh && o.material?.userData?.paint
      if (!u) return
      u.uOn.value = color ? 1 : 0
      if (color) u.uPaint.value.set(color) // three converts the sRGB hex to linear itself
    })
  }, [model, color])

  // racing number on the doors (null = none); the sticker shape is made once, the number just redrawn
  useLayoutEffect(() => {
    let d = model.userData.decals
    if (number == null) {
      if (d) d.mesh.visible = false
      return
    }
    if (d === undefined) d = model.userData.decals = buildDecals(model, length, numberAt)
    if (!d) return
    const draw = () => {
      drawNumber(d.canvas, number)
      d.texture.needsUpdate = true
    }
    draw()
    document.fonts?.ready.then(draw)
    d.mesh.visible = true
  }, [model, number, length, numberAt])

  const three = useThree()
  const hold = !!onReady
  useLayoutEffect(() => {
    if (hold) model.visible = false
  }, [model, hold])
  useEffect(() => {
    if (!hold) return
    let alive = true
    warmUp(three.gl, three.scene, three.camera, model, () => alive).then(() => {
      if (!alive) return
      model.visible = true
      onReady()
    })
    return () => (alive = false)
  }, [model, hold]) // eslint-disable-line react-hooks/exhaustive-deps

  return <primitive object={model} {...props} />
}

// only the first two cars load up front; the rest download when picked in the Garage
CARS.slice(0, 2).forEach((c) => useGLTF.preload(c.model))
