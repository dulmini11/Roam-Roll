import { useLayoutEffect, useMemo } from 'react'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { CARS } from './cars'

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
 */
export default function CarModel({ url, length = 4.6, paint, hide, body, color, ...props }) {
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

    car.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true
        o.receiveShadow = true
        // body panels (named in cars.js) can be repainted; everything else keeps its look
        if (body && o.material && !Array.isArray(o.material) && new RegExp(body, 'i').test(o.material.name)) o.material = paintable(o.material, paint)
        else if (paint && o.material) o.material = tonePaint(o.material, paint)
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
    return wrap
  }, [scene, length, paint, hide, body])

  // repaint live: just update the body materials' colour, no reload
  useLayoutEffect(() => {
    model.traverse((o) => {
      const u = o.isMesh && o.material?.userData?.paint
      if (!u) return
      u.uOn.value = color ? 1 : 0
      if (color) u.uPaint.value.set(color) // three converts the sRGB hex to linear itself
    })
  }, [model, color])

  return <primitive object={model} {...props} />
}

// only the first two cars load up front; the rest download when picked in the Garage
CARS.slice(0, 2).forEach((c) => useGLTF.preload(c.model))
