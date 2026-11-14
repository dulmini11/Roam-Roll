import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { bakeParts, meshesUnder, normalizeParts } from './kit'
import { seededRandom } from '../world/track'

const CLOUD_URL = '/models/island/cloud.glb'

/** Your cloud model (stacked soft puff cards), scaled to 1 m long */
export function useCloud() {
  const scene = useGLTF(CLOUD_URL).scene
  return useMemo(() => {
    const parts = normalizeParts(bakeParts(meshesUnder(scene), scene, { doubleSide: true }), { length: 1 })
    // The puff shape is in the texture's transparency. Lit + pre-multiplied it renders grey-black,
    // so draw it unlit pure white and use the texture only as the shape.
    return parts.map(({ geometry, material }) => ({
      geometry,
      material: new THREE.MeshBasicMaterial({
        color: '#ffffff',
        alphaMap: material.map,
        transparent: true,
        opacity: 0.12,
        depthWrite: false,
        side: THREE.DoubleSide,
        fog: false,
      }),
    }))
  }, [scene])
}

/** Clouds from your cloud .glb, drifting slowly high above the island */
export function GlbClouds({ count = 18, radius = 430, height = 55 }) {
  const parts = useCloud()
  const refs = useRef([])
  const clouds = useMemo(() => {
    const rand = seededRandom(41)
    return Array.from({ length: count }, () => ({
      // spread around the island, over the sea, so they frame the view without hiding the track
      ...(() => {
        const a = rand() * Math.PI * 2
        const r = radius * (0.85 + rand() * 0.5)
        return { x: Math.cos(a) * r * 1.2, z: Math.sin(a) * r * 0.85 }
      })(),
      y: height + rand() * 60,
      size: 45 + rand() * 50,
      rot: rand() * Math.PI * 2,
      speed: 2 + rand() * 3,
    }))
  }, [count, radius, height])

  const dummy = useMemo(() => new THREE.Object3D(), [])
  const write = () => {
    clouds.forEach((c, i) => {
      dummy.position.set(c.x, c.y, c.z)
      dummy.rotation.set(0, c.rot, 0)
      dummy.scale.setScalar(c.size)
      dummy.updateMatrix()
      refs.current.forEach((m) => m && m.setMatrixAt(i, dummy.matrix))
    })
    refs.current.forEach((m) => m && (m.instanceMatrix.needsUpdate = true))
  }
  useLayoutEffect(() => {
    write()
    refs.current.forEach((m) => m && m.computeBoundingSphere())
  })
  useFrame((_, dt) => {
    const limit = radius * 1.9
    clouds.forEach((c) => {
      c.x += c.speed * dt
      if (c.x > limit) c.x = -limit
    })
    write()
  })

  return parts.map((p, i) => (
    <instancedMesh
      key={i}
      ref={(el) => (refs.current[i] = el)}
      args={[p.geometry, p.material, clouds.length]}
      frustumCulled={false}
    />
  ))
}
