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

/**
 * Loads a car .glb and normalises it: length along X, sitting on y = 0,
 * centred, and scaled to `length` metres — so any model drops in the same way.
 */
export default function CarModel({ url, length = 4.6, paint, ...props }) {
  const { scene } = useGLTF(url)

  const model = useMemo(() => {
    const car = scene.clone(true)
    const wrap = new THREE.Group()
    wrap.add(car)

    let box = new THREE.Box3().setFromObject(wrap)
    let size = box.getSize(new THREE.Vector3())
    if (size.z > size.x) {
      car.rotation.y = Math.PI / 2
      box = new THREE.Box3().setFromObject(wrap)
      size = box.getSize(new THREE.Vector3())
    }

    car.scale.multiplyScalar(length / Math.max(size.x, size.z))
    box = new THREE.Box3().setFromObject(wrap)
    const center = box.getCenter(new THREE.Vector3())
    car.position.set(-center.x, -box.min.y, -center.z)

    car.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true
        o.receiveShadow = true
        if (paint && o.material) o.material = tonePaint(o.material, paint)
      }
    })
    return wrap
  }, [scene, length, paint])

  return <primitive object={model} {...props} />
}

CARS.forEach((c) => useGLTF.preload(c.model))
