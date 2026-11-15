import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { seededRandom } from '../world/track'

/*
 * A full carpet of short grass: thousands of small clumps, each a handful of thin blades
 * (one triangle per blade), dark at the base and bright at the tip, gently swaying.
 * Split into map tiles so tiles off screen are skipped.
 */

const BLADES_PER_CLUMP = 6

// one clump of blades around (0,0); uv.y = 0 at the base, 1 at the tip
function clumpGeometry(rand) {
  const pos = []
  const uv = []
  const nrm = []
  for (let b = 0; b < BLADES_PER_CLUMP; b++) {
    const a = rand() * Math.PI * 2
    const r = Math.sqrt(rand()) * 0.32
    const x = Math.cos(a) * r
    const z = Math.sin(a) * r
    const w = 0.035 + rand() * 0.035 // half width at the base
    const h = 0.22 + rand() * 0.26 // short grass
    const turn = rand() * Math.PI
    const lean = (rand() - 0.5) * 0.18
    const cx = Math.cos(turn) * w
    const cz = Math.sin(turn) * w
    // base left, base right, tip
    pos.push(x - cx, 0, z - cz, x + cx, 0, z + cz, x + Math.cos(a) * lean, h, z + Math.sin(a) * lean)
    uv.push(0, 0, 1, 0, 0.5, 1)
    for (let k = 0; k < 3; k++) nrm.push(0, 1, 0) // lit like the ground, so the carpet looks even
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3))
  return g
}

function useGrassMaterial(base, tip) {
  const uniforms = useMemo(() => ({ uTime: { value: 0 } }), [])
  const material = useMemo(() => {
    const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide })
    m.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = uniforms.uTime
      shader.uniforms.uBase = { value: new THREE.Color(base) }
      shader.uniforms.uTip = { value: new THREE.Color(tip) }
      shader.vertexShader = 'uniform float uTime;\nvarying float vH;\n' + shader.vertexShader
        .replace('#include <uv_vertex>', '#include <uv_vertex>\nvH = uv.y;')
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          #ifdef USE_INSTANCING
            vec3 ip = instanceMatrix[3].xyz;
            float sway = sin(uTime * 1.6 + ip.x * 0.35 + ip.z * 0.27) * 0.06 + sin(uTime * 3.1 + ip.x * 1.7) * 0.02;
            transformed.x += sway * uv.y;
            transformed.z += sway * 0.6 * uv.y;
          #endif`
        )
      shader.fragmentShader = 'uniform vec3 uBase;\nuniform vec3 uTip;\nvarying float vH;\n' + shader.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        diffuseColor.rgb *= mix(uBase, uTip, smoothstep(0.0, 1.0, vH));`
      )
    }
    return m
  }, [base, tip, uniforms])
  useFrame(({ clock }) => (uniforms.uTime.value = clock.elapsedTime))
  return material
}

/**
 * size: square area (metres, centred on 0,0) · spacing: metres between clumps (smaller = denser)
 * isClear(x, z): false where grass shouldn't grow (road, water, buildings)
 */
export default function GrassCarpet({ size = 240, spacing = 0.7, tile = 30, isClear, spots, scale = 1, base = '#4f8f36', tip = '#bfe27a' }) {
  const geometry = useMemo(() => clumpGeometry(seededRandom(7)), [])
  const material = useGrassMaterial(base, tip)

  const tiles = useMemo(() => {
    const rand = seededRandom(19)
    const half = size / 2
    const map = new Map()
    const tint = new THREE.Color()
    const add = (px, pz) => {
      const key = `${Math.floor(px / tile)},${Math.floor(pz / tile)}`
      if (!map.has(key)) map.set(key, [])
      const v = 0.85 + rand() * 0.3
      tint.setRGB(v * (0.95 + rand() * 0.1), v, v * (0.9 + rand() * 0.1))
      map.get(key).push({ x: px, z: pz, rot: rand() * Math.PI * 2, s: scale * (0.8 + rand() * 0.5), c: tint.clone() })
    }
    // `spots` mode: tufts at given places (big maps); otherwise a full carpet on a grid
    if (spots) {
      for (const t of spots) add(t.x, t.z)
      return [...map.values()]
    }
    for (let x = -half; x < half; x += spacing)
      for (let z = -half; z < half; z += spacing) {
        const px = x + (rand() - 0.5) * spacing
        const pz = z + (rand() - 0.5) * spacing
        if (isClear && !isClear(px, pz)) continue
        const key = `${Math.floor(px / tile)},${Math.floor(pz / tile)}`
        if (!map.has(key)) map.set(key, [])
        // slight colour and height variation per clump so the carpet isn't flat
        const v = 0.85 + rand() * 0.3
        tint.setRGB(v * (0.95 + rand() * 0.1), v, v * (0.9 + rand() * 0.1))
        map.get(key).push({ x: px, z: pz, rot: rand() * Math.PI * 2, s: 0.8 + rand() * 0.5, c: tint.clone() })
      }
    return [...map.values()]
  }, [size, spacing, tile, isClear, spots, scale])

  return tiles.map((items, i) => <Tile key={i} geometry={geometry} material={material} items={items} />)
}

function Tile({ geometry, material, items }) {
  const ref = useRef()
  useLayoutEffect(() => {
    const d = new THREE.Object3D()
    items.forEach((it, i) => {
      d.position.set(it.x, 0.02, it.z)
      d.rotation.set(0, it.rot, 0)
      d.scale.set(it.s > 1 ? it.s : 1, it.s, it.s > 1 ? it.s : 1)
      d.updateMatrix()
      ref.current.setMatrixAt(i, d.matrix)
      ref.current.setColorAt(i, it.c)
    })
    ref.current.instanceMatrix.needsUpdate = true
    ref.current.instanceColor.needsUpdate = true
    ref.current.computeBoundingSphere()
  }, [items])
  return <instancedMesh ref={ref} args={[geometry, material, items.length]} receiveShadow />
}
