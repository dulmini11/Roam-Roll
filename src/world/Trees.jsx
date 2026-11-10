import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import Instanced from './Instanced'
import { scatter, seededRandom } from './track'

// Leaf colour palettes: [main, highlight]
const PALETTES = [
  ['#ff7a2f', '#ffb25a'], // orange
  ['#c9332c', '#f0623e'], // red
  ['#ff7fa8', '#ffb3cc'], // pink
  ['#e3b934', '#f6e06a'], // yellow
  ['#6cbf4a', '#b6e06a'], // green
]
const SHADE = new THREE.Color('#4a1838') // purple-ish shadow colour inside the crowns

// Leaves per crown (scaled by crown size) and base leaf size. More + smaller = fluffier.
const LEAF_DENSITY = 300
const LEAF_SIZE = 0.17

const UP = new THREE.Vector3(0, 1, 0)
const Z = new THREE.Vector3(0, 0, 1)

// White leaf shape on a transparent canvas; instance colours tint it
function makeLeafTexture() {
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const ctx = c.getContext('2d')
  ctx.fillStyle = '#fff'
  // chunky, slightly irregular rounded square, like a little paper flake
  ctx.beginPath()
  const corners = [[6, 10], [54, 4], [60, 52], [10, 60]]
  ctx.moveTo((corners[3][0] + corners[0][0]) / 2, (corners[3][1] + corners[0][1]) / 2)
  for (let i = 0; i < 4; i++) {
    const [x, y] = corners[i]
    const [nx, ny] = corners[(i + 1) % 4]
    ctx.quadraticCurveTo(x, y, (x + nx) / 2, (y + ny) / 2)
  }
  ctx.fill()
  const tex = new THREE.CanvasTexture(c)
  // no mipmaps: with alphaTest, mipmapped leaves shrink and disappear at a distance
  tex.generateMipmaps = false
  tex.minFilter = THREE.LinearFilter
  return tex
}

// Builds every tree: trunk + branches (cylinders) and a cloud of leaf cards per crown blob
function buildForest(spots) {
  const rand = seededRandom(1234)
  const leaves = [] // { m: Matrix4, c: Color }
  const wood = [] // Matrix4
  const fallen = [] // { x, z, rot, s, c }
  const cores = [] // { m: Matrix4, c: Color }

  const q = new THREE.Quaternion()
  const q2 = new THREE.Quaternion()
  const s = new THREE.Vector3()
  const n = new THREE.Vector3()
  const p = new THREE.Vector3()
  const color = new THREE.Color()

  const addLimb = (from, to, radius) => {
    const dir = new THREE.Vector3().subVectors(to, from)
    const len = dir.length()
    q.setFromUnitVectors(UP, dir.normalize())
    wood.push(new THREE.Matrix4().compose(from.clone(), q.clone(), new THREE.Vector3(radius, len, radius)))
  }

  for (const spot of spots) {
    // tree size varies a lot: small saplings up to big old trees
    const size = 0.6 + spot.s * 1.3
    // some trees have finer leaves than others
    const leafScale = 0.8 + rand() * 0.45
    const [main, light] = PALETTES[Math.floor(spot.r * PALETTES.length) % PALETTES.length]
    const cMain = new THREE.Color(main)
    const cLight = new THREE.Color(light)

    // Trunk with a slight lean
    const base = new THREE.Vector3(spot.x, 0, spot.z)
    const top = new THREE.Vector3(spot.x + (rand() - 0.5) * 0.8, 3.6 * size, spot.z + (rand() - 0.5) * 0.8)
    addLimb(base, top, 0.32 * size)

    // Crown blobs around the top of the trunk
    const blobs = [{ c: top.clone().add(new THREE.Vector3(0, 1.2 * size, 0)), r: 2 * size }]
    const extra = 2 + Math.floor(rand() * 2 + size * 1.5)
    for (let b = 0; b < extra; b++) {
      const a = (b / extra) * Math.PI * 2 + rand()
      const r = (0.9 + rand() * 0.8) * size
      const reach = (1.4 + rand() * 0.8) * size
      const c = top.clone().add(new THREE.Vector3(Math.cos(a) * reach, (rand() * 1.8 - 0.6) * size, Math.sin(a) * reach))
      blobs.push({ c, r })
      addLimb(top.clone().lerp(base, 0.25), c, 0.13 * size) // branch to each blob
    }

    for (const blob of blobs) {
      // dark solid core behind the leaves so no sky shows through gaps
      cores.push({
        m: new THREE.Matrix4().compose(blob.c.clone(), new THREE.Quaternion(), new THREE.Vector3().setScalar(blob.r * 0.74)),
        c: cMain.clone().lerp(SHADE, 0.72),
      })

      const count = Math.floor(blob.r * blob.r * LEAF_DENSITY)
      for (let i = 0; i < count; i++) {
        // random direction, mostly near the surface so the crown reads as a soft ball
        n.set(rand() * 2 - 1, rand() * 2 - 1, rand() * 2 - 1)
        if (n.lengthSq() < 0.0001) continue
        n.normalize()
        // most leaves sit on the outer shell so the crown surface has no holes
        const depth = 0.72 + Math.sqrt(rand()) * 0.33
        p.copy(blob.c).addScaledVector(n, blob.r * depth)

        // leaf faces roughly outward, with a random spin and tilt
        q.setFromUnitVectors(Z, n)
        q2.setFromEuler(new THREE.Euler((rand() - 0.5) * 1.2, (rand() - 0.5) * 1.2, rand() * Math.PI * 2))
        q.multiply(q2)
        // mixed leaf sizes: mostly small, a few bigger ones
        const ls = LEAF_SIZE * leafScale * (0.55 + rand() * rand() * 1.3)
        s.set(ls, ls, ls)
        const m = new THREE.Matrix4().compose(p.clone(), q.clone(), s.clone())

        // shading: darker underneath and deeper inside, brighter on top
        const up = n.y * 0.5 + 0.5
        const light01 = THREE.MathUtils.clamp(up * 0.75 + (depth - 0.72) * 1.3 + (rand() - 0.5) * 0.25, 0, 1)
        color.copy(SHADE).lerp(cMain, Math.min(1, light01 * 1.6))
        if (light01 > 0.65) color.lerp(cLight, (light01 - 0.65) * 2)
        leaves.push({ m, c: color.clone() })
      }
    }

    // a few fallen leaves on the ground around the tree
    for (let i = 0; i < 14; i++) {
      const a = rand() * Math.PI * 2
      const d = rand() * 4.5 * size
      fallen.push({
        x: spot.x + Math.cos(a) * d,
        z: spot.z + Math.sin(a) * d,
        rot: rand() * Math.PI * 2,
        s: 0.25 + rand() * 0.2,
        c: cMain.clone().lerp(SHADE, rand() * 0.4),
      })
    }
  }

  return { leaves, wood, fallen, cores }
}

function useWindMaterial(texture) {
  const uniforms = useMemo(() => ({ uTime: { value: 0 } }), [])
  const material = useMemo(() => {
    const mat = new THREE.MeshLambertMaterial({
      map: texture,
      alphaTest: 0.5,
      side: THREE.DoubleSide,
    })
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = uniforms.uTime
      shader.vertexShader = 'uniform float uTime;\n' + shader.vertexShader.replace(
        '#include <project_vertex>',
        `
        vec4 mvPosition = vec4( transformed, 1.0 );
        #ifdef USE_INSTANCING
          mvPosition = instanceMatrix * mvPosition;
          vec3 ip = instanceMatrix[3].xyz;
          float sway = sin(uTime * 1.2 + ip.x * 0.15 + ip.z * 0.15);
          float flutter = sin(uTime * 4.0 + ip.x * 3.1 + ip.y * 2.3 + ip.z * 1.7);
          float h = max(ip.y - 2.0, 0.0) * 0.06;
          mvPosition.x += sway * h + flutter * 0.03;
          mvPosition.z += sway * h * 0.6;
          mvPosition.y += flutter * 0.025;
        #endif
        mvPosition = modelViewMatrix * mvPosition;
        gl_Position = projectionMatrix * mvPosition;
        `
      )
    }
    return mat
  }, [texture, uniforms])

  useFrame(({ clock }) => {
    uniforms.uTime.value = clock.elapsedTime
  })
  return material
}

function LeafyTrees({ spots }) {
  const leafRef = useRef()
  const woodRef = useRef()
  const fallenRef = useRef()
  const coreRef = useRef()

  const texture = useMemo(makeLeafTexture, [])
  const forest = useMemo(() => buildForest(spots), [spots])
  const leafMat = useWindMaterial(texture)

  const leafGeo = useMemo(() => new THREE.PlaneGeometry(1, 1), [])
  const woodGeo = useMemo(() => new THREE.CylinderGeometry(0.7, 1, 1, 6).translate(0, 0.5, 0), [])
  const woodMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#7a5468', roughness: 0.9, flatShading: true }), [])
  const coreGeo = useMemo(() => new THREE.IcosahedronGeometry(1, 1), [])
  const coreMat = useMemo(() => new THREE.MeshBasicMaterial(), []) // unlit: reads as deep shade, no facets
  const fallenGeo = useMemo(() => new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), [])
  const fallenMat = useMemo(() => new THREE.MeshLambertMaterial({ map: texture, alphaTest: 0.5 }), [texture])

  useLayoutEffect(() => {
    forest.leaves.forEach((l, i) => {
      leafRef.current.setMatrixAt(i, l.m)
      leafRef.current.setColorAt(i, l.c)
    })
    leafRef.current.instanceMatrix.needsUpdate = true
    leafRef.current.instanceColor.needsUpdate = true
    leafRef.current.computeBoundingSphere()

    forest.cores.forEach((c, i) => {
      coreRef.current.setMatrixAt(i, c.m)
      coreRef.current.setColorAt(i, c.c)
    })
    coreRef.current.instanceMatrix.needsUpdate = true
    coreRef.current.instanceColor.needsUpdate = true
    coreRef.current.computeBoundingSphere()

    forest.wood.forEach((m, i) => woodRef.current.setMatrixAt(i, m))
    woodRef.current.instanceMatrix.needsUpdate = true
    woodRef.current.computeBoundingSphere()

    const d = new THREE.Object3D()
    forest.fallen.forEach((f, i) => {
      d.position.set(f.x, 0.04, f.z)
      d.rotation.set(0, f.rot, 0)
      d.scale.setScalar(f.s)
      d.updateMatrix()
      fallenRef.current.setMatrixAt(i, d.matrix)
      fallenRef.current.setColorAt(i, f.c)
    })
    fallenRef.current.instanceMatrix.needsUpdate = true
    fallenRef.current.instanceColor.needsUpdate = true
    fallenRef.current.computeBoundingSphere()
  }, [forest])

  return (
    <group>
      <instancedMesh ref={leafRef} args={[leafGeo, leafMat, forest.leaves.length]} receiveShadow />
      <instancedMesh ref={coreRef} args={[coreGeo, coreMat, forest.cores.length]} castShadow receiveShadow />
      <instancedMesh ref={woodRef} args={[woodGeo, woodMat, forest.wood.length]} castShadow receiveShadow />
      <instancedMesh ref={fallenRef} args={[fallenGeo, fallenMat, forest.fallen.length]} receiveShadow />
    </group>
  )
}

function Pines({ spots }) {
  const g = useMemo(
    () => ({
      trunk: new THREE.CylinderGeometry(0.25, 0.4, 2, 6).translate(0, 1, 0),
      low: new THREE.ConeGeometry(1.8, 2.4, 7).translate(0, 2.6, 0),
      high: new THREE.ConeGeometry(1.3, 2, 7).translate(0, 4, 0),
    }),
    []
  )
  const m = useMemo(
    () => ({
      trunk: new THREE.MeshStandardMaterial({ color: '#7a5468', flatShading: true }),
      pine: new THREE.MeshStandardMaterial({ color: '#2f7f5a', flatShading: true }),
    }),
    []
  )
  const place = useMemo(
    () => (t, d) => {
      const s = 0.8 + t.s * 0.8
      d.position.set(t.x, 0, t.z)
      d.rotation.y = t.r * 6
      d.scale.set(s, s * (1 + t.s * 0.4), s)
    },
    []
  )
  return (
    <>
      <Instanced items={spots} geometry={g.trunk} material={m.trunk} place={place} />
      <Instanced items={spots} geometry={g.low} material={m.pine} place={place} />
      <Instanced items={spots} geometry={g.high} material={m.pine} place={place} />
    </>
  )
}

export default function Trees() {
  const { leafy, pine } = useMemo(() => {
    const all = scatter(200, 7, { roadGap: 10 })
    return {
      leafy: all.filter((t) => t.r < 0.8).map((t) => ({ ...t, r: t.r / 0.8 })),
      pine: all.filter((t) => t.r >= 0.8),
    }
  }, [])

  return (
    <group>
      <LeafyTrees spots={leafy} />
      <Pines spots={pine} />
    </group>
  )
}
