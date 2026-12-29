import { useEffect, useMemo } from 'react'
import * as THREE from 'three'

/*
 * Smoke and black marks from the back tyres while the car slides.
 * Both have a fixed number of pieces that are used again and again, so nothing is created during a race.
 */
const PUFFS = 90
const MARKS = 420 // short pieces of tyre mark, both wheels together
const PIECE = 0.45 // metres of road per piece
const WHEELS = [-0.8, 0.8] // metres to the side of the car's middle
const BACK = 1.3 // metres behind it
const WIDTH = 0.1 // half a tyre

const SMOKE = {
  uniforms: { color: { value: null }, height: { value: 1 } },
  vertexShader: /* glsl */ `
    attribute float size;
    attribute float alpha;
    uniform float height;
    varying float vAlpha;
    void main() {
      vec4 p = modelViewMatrix * vec4(position, 1.0);
      gl_Position = projectionMatrix * p;
      gl_PointSize = alpha > 0.0 ? size * projectionMatrix[1][1] * height * 0.5 / max(0.1, -p.z) : 0.0;
      vAlpha = alpha * smoothstep(0.6, 2.5, -p.z); // never a white screen when a puff meets the camera
    }`,
  fragmentShader: /* glsl */ `
    uniform vec3 color;
    varying float vAlpha;
    void main() {
      float d = length(gl_PointCoord - 0.5) * 2.0;
      float a = vAlpha * pow(max(0.0, 1.0 - d), 1.4);
      if (a < 0.004) discard;
      gl_FragColor = vec4(color, a);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
}

function makeSmoke(color) {
  const geometry = new THREE.BufferGeometry()
  const add = (name, n) => {
    const a = new THREE.BufferAttribute(new Float32Array(PUFFS * n), n).setUsage(THREE.DynamicDrawUsage)
    geometry.setAttribute(name, a)
    return a
  }
  const at = add('position', 3)
  const size = add('size', 1)
  const alpha = add('alpha', 1)
  const material = new THREE.ShaderMaterial({ ...SMOKE, uniforms: { color: { value: new THREE.Color(color) }, height: { value: 1 } }, transparent: true, depthWrite: false })
  const mesh = new THREE.Points(geometry, material)
  mesh.frustumCulled = false
  mesh.renderOrder = 4
  const drawn = new THREE.Vector2()
  mesh.onBeforeRender = (gl) => (material.uniforms.height.value = gl.getRenderTarget()?.height ?? gl.getDrawingBufferSize(drawn).y)
  const puffs = Array.from({ length: PUFFS }, () => ({ age: 9, life: 1, vx: 0, vy: 0, vz: 0, big: 1, thick: 0 }))
  let next = 0
  return {
    mesh,
    puff(x, y, z, vx, vz, thick, S) {
      const p = puffs[next]
      Object.assign(p, { age: 0, life: 0.75 + Math.random() * 0.6, vx: vx + (Math.random() - 0.5) * S, vy: (0.5 + Math.random() * 0.7) * S, vz: vz + (Math.random() - 0.5) * S, big: (2 + Math.random() * 1.4) * S, thick })
      at.setXYZ(next, x, y, z)
      next = (next + 1) % PUFFS
    },
    step(dt) {
      let any = false
      puffs.forEach((p, i) => {
        if (p.age >= p.life) return alpha.setX(i, 0)
        any = true
        p.age += dt
        const k = Math.min(1, p.age / p.life)
        const slow = Math.exp(-2.2 * dt)
        p.vx *= slow
        p.vz *= slow
        at.setXYZ(i, at.getX(i) + p.vx * dt, at.getY(i) + p.vy * dt, at.getZ(i) + p.vz * dt)
        size.setX(i, p.big * (0.3 + 0.7 * Math.sqrt(k)))
        alpha.setX(i, p.thick * Math.min(1, k * 7) * (1 - k) ** 1.3)
      })
      if (any || mesh.userData.any) at.needsUpdate = size.needsUpdate = alpha.needsUpdate = true
      mesh.userData.any = any
    },
  }
}

function makeMarks() {
  const geometry = new THREE.BufferGeometry()
  const at = new THREE.BufferAttribute(new Float32Array(MARKS * 12), 3).setUsage(THREE.DynamicDrawUsage)
  const ink = new THREE.BufferAttribute(new Float32Array(MARKS * 16), 4).setUsage(THREE.DynamicDrawUsage)
  const index = []
  for (let i = 0; i < MARKS * 4; i += 4) index.push(i, i + 1, i + 2, i + 1, i + 3, i + 2)
  geometry.setAttribute('position', at)
  geometry.setAttribute('color', ink)
  geometry.setIndex(index)
  const material = new THREE.MeshBasicMaterial({ color: '#08080a', vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })
  const mesh = new THREE.Mesh(geometry, material)
  mesh.frustumCulled = false
  mesh.renderOrder = 1
  const last = WHEELS.map(() => null) // where each wheel's mark has got to
  let next = 0
  return {
    mesh,
    lift: () => last.fill(null),
    draw(w, x, y, z, dark, S) {
      const from = last[w]
      if (!from) return void (last[w] = { x, y, z, dark: 0, edge: null })
      const dx = x - from.x
      const dz = z - from.z
      const far = Math.hypot(dx, dz)
      if (far < PIECE * S) return
      if (far > PIECE * S * 12) return void (last[w] = null) // the car was put somewhere else
      const ex = (-dz / far) * WIDTH * S
      const ez = (dx / far) * WIDTH * S
      const start = from.edge ?? [from.x + ex, from.z + ez, from.x - ex, from.z - ez]
      const end = [x + ex, z + ez, x - ex, z - ez]
      const v = next * 4
      at.setXYZ(v, start[0], from.y, start[1])
      at.setXYZ(v + 1, start[2], from.y, start[3])
      at.setXYZ(v + 2, end[0], y, end[1])
      at.setXYZ(v + 3, end[2], y, end[3])
      for (let q = 0; q < 4; q++) ink.setXYZW(v + q, 1, 1, 1, q < 2 ? from.dark : dark)
      at.needsUpdate = ink.needsUpdate = true
      next = (next + 1) % MARKS
      last[w] = { x, y, z, dark, edge: end }
    },
  }
}

/** Hands its update function to `run`; PlayerCar calls it every frame. S = scene units per car metre */
export default function TyreEffects({ run, S, night }) {
  const [smoke, marks] = useMemo(() => [makeSmoke(night ? '#6f6a80' : '#d9d6da'), makeMarks()], [night])
  useEffect(
    () => () => {
      for (const { mesh } of [smoke, marks]) {
        mesh.geometry.dispose()
        mesh.material.dispose()
      }
    },
    [smoke, marks]
  )
  useEffect(() => {
    let due = 0
    run.current = (car, ground, slope, dt) => {
      const slide = Math.min(1, Math.max(0, (Math.abs(car.slip) - 3) / 7)) * (Math.abs(car.speed) > 5 ? 1 : 0)
      if (slide > 0) {
        const fx = Math.sin(car.h)
        const fz = Math.cos(car.h)
        due += dt * (14 + 34 * slide)
        const puff = due >= 1
        WHEELS.forEach((side, w) => {
          const x = (car.x - fx * BACK + fz * side) * S
          const z = (car.z - fz * BACK - fx * side) * S
          const y = ground - slope * BACK * S
          marks.draw(w, x, y + 0.03 * S, z, 0.16 + 0.34 * slide, S)
          if (puff) smoke.puff(x, y + 0.35 * S, z, car.vx * 0.3 * S, car.vz * 0.3 * S, (night ? 0.3 : 0.42) * (0.4 + 0.6 * slide), S)
        })
        if (puff) due %= 1
      } else marks.lift()
      smoke.step(dt)
    }
    return () => (run.current = null)
  }, [run, S, night, smoke, marks])
  return (
    <>
      <primitive object={marks.mesh} />
      <primitive object={smoke.mesh} />
    </>
  )
}
