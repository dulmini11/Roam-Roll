import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import Instanced from './Instanced'
import { scatter, seededRandom, distanceToRoad, ROAD_WIDTH } from './track'
import { nearBuilding } from './villageLayout'

// Leaf colour palettes: [main, highlight]
// spots may set `p` to pick a palette; otherwise the first five are chosen at random
const PALETTES = [
  ['#ff7a2f', '#ffb25a'], // orange
  ['#c9332c', '#f0623e'], // red
  ['#ff7fa8', '#ffb3cc'], // pink
  ['#e3b934', '#f6e06a'], // yellow
  ['#6cbf4a', '#b6e06a'], // green
  ['#3f8f3a', '#86c95e'], // 5: forest green
  ['#2f7a45', '#6fbf63'], // 6: deep green
  ['#7fb83a', '#c4e070'], // 7: lime
]
const SHADE = new THREE.Color('#4a1838') // purple-ish shadow colour inside the crowns

// Crowns are made of tight leaf clumps.
// CLUSTER_DENSITY: clumps per crown (scaled by crown size). LEAVES_PER_CLUSTER: leaves in each clump.
// CLUSTER_RADIUS: how tightly a clump is packed. LEAF_SIZE: size of one leaf.
const CLUSTER_DENSITY = 26
const LEAVES_PER_CLUSTER = 26
const CLUSTER_RADIUS = 0.27
const LEAF_SIZE = 0.18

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

// Speckled "many leaves" texture for the crown cores, so gaps between clumps look like deeper foliage
function makeCoreTexture() {
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const ctx = c.getContext('2d')
  ctx.fillStyle = '#888888'
  ctx.fillRect(0, 0, 256, 256)
  const rand = seededRandom(77)
  for (let i = 0; i < 1400; i++) {
    const v = Math.floor(110 + rand() * 145)
    ctx.fillStyle = `rgb(${v},${v},${v})`
    const x = rand() * 256
    const y = rand() * 256
    const w = 3 + rand() * 5
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(rand() * Math.PI)
    ctx.fillRect(-w / 2, -w / 2, w, w)
    ctx.restore()
  }
  const tex = new THREE.CanvasTexture(c)
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(3, 2)
  // kept linear on purpose: it is a brightness mask multiplied by the tree colour
  return tex
}

// Builds every tree: trunk + branches (cylinders) and a cloud of leaf cards per crown blob
// keepClear(x, z): false where fallen leaves shouldn't land (roads)
const villageClear = (x, z) => distanceToRoad(x, z) >= ROAD_WIDTH / 2 + 3

function buildForest(spots, keepClear = villageClear) {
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
    const size = spot.size ?? 0.6 + spot.s * 1.3
    // some trees have finer leaves than others
    // spots can ask for bigger leaves (`leaf`) and fewer clumps (`density`) — good for far-away forests
    const leafScale = (spot.leaf ?? 1) * (0.8 + rand() * 0.45)
    // most trees are bright; about 1 in 5 is a darker, shadier tree
    const treeTone = rand() < 0.2 ? -0.2 : 0.08
    const [main, light] = PALETTES[spot.p ?? Math.floor(spot.r * 5) % 5]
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
      // every crown section gets its own uneven, stretched shape so trees don't look like balls
      const stretch = new THREE.Vector3(0.8 + rand() * 0.45, 0.62 + rand() * 0.35, 0.8 + rand() * 0.45)
      const lump = [rand() * 6, rand() * 6, rand() * 6]

      // invisible core: draws nothing, only casts the tree's shadow on the ground
      cores.push({
        m: new THREE.Matrix4().compose(blob.c.clone(), new THREE.Quaternion(), new THREE.Vector3().setScalar(blob.r * 0.82)),
        c: cMain.clone().lerp(SHADE, treeTone < 0 ? 0.45 : 0.3),
      })

      // Leaves grow in tight clumps spread over the crown
      const clusters = Math.floor(blob.r * blob.r * CLUSTER_DENSITY * (spot.density ?? 1))
      for (let k = 0; k < clusters; k++) {
        n.set(rand() * 2 - 1, rand() * 2 - 1, rand() * 2 - 1)
        if (n.lengthSq() < 0.0001) continue
        n.normalize()
        // clumps fill the whole crown (more toward the outside), with a lumpy, uneven edge
        const bumps = 1 + Math.sin(n.x * 3 + lump[0]) * 0.12 + Math.sin(n.y * 4 + lump[1]) * 0.1 + Math.sin(n.z * 3 + lump[2]) * 0.12
        const depth = (0.62 + Math.sqrt(rand()) * 0.42) * bumps // packed toward the outside so crowns have few gaps
        const tip = blob.c.clone().add(n.clone().multiplyScalar(blob.r * depth).multiply(stretch))
        const cr = (CLUSTER_RADIUS + rand() * CLUSTER_RADIUS * 0.5) * leafScale * Math.min(1.2, 0.75 + size * 0.25)

        // each clump gets its own brightness so clumps read as separate bunches
        const clumpLight = (rand() - 0.5) * 0.3
        const perClump = Math.floor(LEAVES_PER_CLUSTER * (0.7 + rand() * 0.6))
        for (let i = 0; i < perClump; i++) {
          // random point in a small ball, squashed into a dome facing outward
          p.set(rand() * 2 - 1, rand() * 2 - 1, rand() * 2 - 1)
          if (p.lengthSq() > 1) p.multiplyScalar(1 / Math.sqrt(p.lengthSq()))
          const along = p.dot(n)
          p.addScaledVector(n, -along * 0.5 + 0.25) // flatten + push outward
          const outer = THREE.MathUtils.clamp(p.dot(n), -1, 1)
          const local = p.clone()
          p.multiplyScalar(cr).add(tip)

          // leaf faces mostly outward from the crown, tilted by its spot in the clump
          const facing = local.multiplyScalar(0.7).add(n).normalize()
          q.setFromUnitVectors(Z, facing)
          q2.setFromEuler(new THREE.Euler((rand() - 0.5) * 1.4, (rand() - 0.5) * 1.4, rand() * Math.PI * 2))
          q.multiply(q2)
          // mixed leaf sizes: mostly small, a few bigger ones
          const ls = LEAF_SIZE * leafScale * (0.55 + rand() * rand() * 1.2)
          s.set(ls, ls, ls)
          const m = new THREE.Matrix4().compose(p.clone(), q.clone(), s.clone())

          // shading: top of crown and outside of each clump are brighter
          const up = n.y * 0.5 + 0.5
          const light01 = THREE.MathUtils.clamp(
            0.25 + up * 0.5 + (outer + 1) * 0.2 + (depth - 0.8) * 0.6 + clumpLight + treeTone + (rand() - 0.5) * 0.2,
            0,
            1
          )
          // only the bottom / inner leaves fade toward the shadow colour
          color.copy(SHADE).lerp(cMain, Math.min(1, light01 * 2))
          if (light01 > 0.6) color.lerp(cLight, (light01 - 0.6) * 1.8)
          leaves.push({ m, c: color.clone() })
        }
      }
    }

    // a few fallen leaves on the ground around the tree
    for (let i = 0; i < 14; i++) {
      const a = rand() * Math.PI * 2
      const d = rand() * 4.5 * size
      const fx = spot.x + Math.cos(a) * d
      const fz = spot.z + Math.sin(a) * d
      const fs = 0.25 + rand() * 0.2
      const frot = rand() * Math.PI * 2
      if (!keepClear(fx, fz)) continue // keep the road clear
      fallen.push({
        x: fx,
        z: fz,
        rot: frot,
        s: fs,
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
      color: new THREE.Color(1.3, 1.3, 1.3), // brighten leaves overall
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
          float h = max(ip.y - 2.0, 0.0) * 0.012;
          mvPosition.x += sway * h + flutter * 0.015;
          mvPosition.z += sway * h * 0.6;
          mvPosition.y += flutter * 0.012;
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

// Level of detail for leaves: [up to this many metres away, share of leaves drawn, leaf size]
// Far trees use fewer, bigger leaves, which look the same from there and cost far less
const LEAF_LEVELS = [
  [12, 1, 1],
  [24, 0.75, 1.15],
  [48, 0.3, 1.8],
  [90, 0.15, 2.5],
  [Infinity, 0.085, 3.1],
]
const LEAF_TILE = 22 // metres: leaves are split into map squares so the ones off screen are skipped

function Leaves({ leaves, material, lod }) {
  const group = useRef()
  const geos = useMemo(() => LEAF_LEVELS.map(([, , size]) => new THREE.PlaneGeometry(size, size)), [])
  const tiles = useMemo(() => {
    const map = new Map()
    for (const l of leaves) {
      const e = l.m.elements
      const key = `${Math.floor(e[12] / LEAF_TILE)},${Math.floor(e[14] / LEAF_TILE)}`
      if (!map.has(key)) map.set(key, [])
      map.get(key).push(l)
    }
    // shuffled, so drawing only the first part of a tile thins every tree in it evenly
    const rand = seededRandom(3)
    for (const t of map.values())
      for (let i = t.length - 1; i > 0; i--) {
        const j = Math.floor(rand() * (i + 1))
        ;[t[i], t[j]] = [t[j], t[i]]
      }
    return [...map.values()]
  }, [leaves])

  useLayoutEffect(() => {
    group.current.children.forEach((mesh, k) => {
      tiles[k].forEach((l, i) => {
        mesh.setMatrixAt(i, l.m)
        mesh.setColorAt(i, l.c)
      })
      mesh.instanceMatrix.needsUpdate = true
      mesh.instanceColor.needsUpdate = true
      mesh.computeBoundingSphere()
    })
  }, [tiles])

  useFrame(({ camera }) => {
    if (!lod) return
    group.current.children.forEach((mesh, k) => {
      const s = mesh.boundingSphere
      if (!s) return
      const d = camera.position.distanceTo(s.center) - s.radius * 0.6
      const level = LEAF_LEVELS.findIndex(([far]) => d < far)
      mesh.geometry = geos[level]
      mesh.count = Math.ceil(tiles[k].length * LEAF_LEVELS[level][1])
    })
  })

  return (
    <group ref={group}>
      {tiles.map((t, k) => (
        <instancedMesh key={k} args={[geos[0], material, t.length]} receiveShadow />
      ))}
    </group>
  )
}

/** `lod`: thin out the leaves of far trees (for locations seen from the road) */
export function LeafyTrees({ spots, keepClear = villageClear, lod = false }) {
  const woodRef = useRef()
  const fallenRef = useRef()
  const coreRef = useRef()

  const texture = useMemo(makeLeafTexture, [])
  const forest = useMemo(() => buildForest(spots, keepClear), [spots, keepClear])
  const leafMat = useWindMaterial(texture)

  const woodGeo = useMemo(() => new THREE.CylinderGeometry(0.7, 1, 1, 6).translate(0, 0.5, 0), [])
  const woodMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#7a5468', roughness: 0.9, flatShading: true }), [])
  const coreGeo = useMemo(() => new THREE.IcosahedronGeometry(1, 1), [])
  const coreTexture = useMemo(makeCoreTexture, [])
  // cores are invisible (no colour, no depth) — they only cast the tree's shadow
  const coreMat = useMemo(() => new THREE.MeshLambertMaterial({ map: coreTexture, colorWrite: false, depthWrite: false }), [coreTexture])
  // the invisible cores are skipped except in the frames that redraw the shadows
  useFrame(({ gl }) => {
    coreRef.current.count = !gl.shadowMap.autoUpdate && !gl.shadowMap.needsUpdate ? 0 : forest.cores.length
  })
  const fallenGeo = useMemo(() => new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), [])
  const fallenMat = useMemo(() => new THREE.MeshLambertMaterial({ map: texture, alphaTest: 0.5 }), [texture])

  useLayoutEffect(() => {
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
      <Leaves leaves={forest.leaves} material={leafMat} lod={lod} />
      <instancedMesh ref={coreRef} args={[coreGeo, coreMat, forest.cores.length]} castShadow receiveShadow />
      <instancedMesh ref={woodRef} args={[woodGeo, woodMat, forest.wood.length]} castShadow receiveShadow />
      <instancedMesh ref={fallenRef} args={[fallenGeo, fallenMat, forest.fallen.length]} receiveShadow />
    </group>
  )
}

export function Pines({ spots }) {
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
    // roadGap 11: crowns and trunks stay off the road
    const all = scatter(250, 7, { roadGap: 11 }).filter((t) => !nearBuilding(t.x, t.z, 10))
    return {
      // about 2 in 3 trees green (palettes 4-7), the rest autumn colours (0-3)
      leafy: [
        ...all.filter((t) => t.r < 0.8).map((t) => ({ ...t, r: t.r / 0.8, p: t.s < 0.66 ? 4 + (Math.floor(t.r * 40) % 4) : Math.floor(t.r * 40) % 4 })),
        // 30 extra green trees (palettes 4-7), kept clear of the road, lake, houses and other trees
        ...scatter(500, 101, { roadGap: 11 })
          .filter((t) => !nearBuilding(t.x, t.z, 11) && all.every((o) => Math.hypot(o.x - t.x, o.z - t.z) > 7))
          .slice(0, 40)
          .map((t) => ({ ...t, p: 4 + (Math.floor(t.r * 40) % 4) })),
        // half as many clumps with bigger leaves: looks much the same, and loads far quicker
      ].map((t) => ({ ...t, density: 0.52, leaf: 1.24 })),
      pine: all.filter((t) => t.r >= 0.8),
    }
  }, [])

  return (
    <group>
      <LeafyTrees spots={leafy} lod />
    </group>
  )
}
