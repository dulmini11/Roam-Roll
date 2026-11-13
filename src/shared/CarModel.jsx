import { useMemo } from 'react'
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
export default function CarModel({ url, length = 4.6, paint, hide, ...props }) {
  const { scene } = useGLTF(url)

  const model = useMemo(() => {
    const car = scene.clone(true)
    const wrap = new THREE.Group()
    wrap.add(car)

    // Some files ship extras far bigger than the car (studio backdrops, floor planes...).
    // Hide any part much larger than the car's typical parts so it doesn't spoil sizing.
    wrap.updateMatrixWorld(true)
    const meshes = []
    car.traverse((o) => o.isMesh && meshes.push({ o, size: new THREE.Box3().setFromObject(o).getSize(new THREE.Vector3()) }))
    const dims = meshes.map((m) => Math.max(m.size.x, m.size.y, m.size.z)).sort((a, b) => a - b)
    const typical = dims[Math.floor(dims.length * 0.9)] || 1
    for (const m of meshes) {
      if (Math.max(m.size.x, m.size.y, m.size.z) > typical * 4 || hide?.includes(m.o.name)) m.o.visible = false
    }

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
        if (paint && o.material) o.material = tonePaint(o.material, paint)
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
  }, [scene, length, paint, hide])

  return <primitive object={model} {...props} />
}

// only the first two cars load up front; the rest download when picked in the Garage
CARS.slice(0, 2).forEach((c) => useGLTF.preload(c.model))
