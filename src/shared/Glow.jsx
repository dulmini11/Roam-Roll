import { useEffect, useLayoutEffect, useMemo } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'

/*
 * Glow round bright things plus dark picture corners, for driving. It gives the look of the postprocessing
 * library's Bloom + Vignette, but does the blurring on small pictures from the start, so it costs far less.
 */
const LEVELS = 6 // each one half the size of the one before; the first is a quarter of the screen
const SPREAD = 0.85

const vertexShader = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }'
const pass = (uniforms, fragmentShader) =>
  new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader, depthTest: false, depthWrite: false, toneMapped: false })

function build(samples) {
  const half = { type: THREE.HalfFloatType, depthBuffer: false }
  const picture = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples })
  const down = Array.from({ length: LEVELS }, () => new THREE.WebGLRenderTarget(1, 1, half))
  const up = Array.from({ length: LEVELS - 1 }, () => new THREE.WebGLRenderTarget(1, 1, half))
  const texel = () => ({ value: new THREE.Vector2() })

  // keeps only what's bright, and shrinks it to a quarter
  const bright = pass({ map: { value: null }, texel: texel(), threshold: { value: 0 }, smoothing: { value: 0 } }, `
    varying vec2 vUv; uniform sampler2D map; uniform vec2 texel; uniform float threshold; uniform float smoothing;
    vec3 lit(vec2 o) {
      vec3 c = min(texture2D(map, vUv + o * texel).rgb, vec3(64.0));
      return c * smoothstep(threshold, threshold + smoothing, dot(c, vec3(0.2126, 0.7152, 0.0722)));
    }
    void main() { gl_FragColor = vec4((lit(vec2(-1.0)) + lit(vec2(1.0, -1.0)) + lit(vec2(-1.0, 1.0)) + lit(vec2(1.0))) * 0.25, 1.0); }`)
  const shrink = pass({ map: { value: null }, texel: texel() }, `
    varying vec2 vUv; uniform sampler2D map; uniform vec2 texel;
    vec3 at(float x, float y) { return texture2D(map, vUv + vec2(x, y) * texel).rgb; }
    void main() {
      gl_FragColor = vec4(at(0.0, 0.0) * 0.5 + (at(-1.0, -1.0) + at(1.0, -1.0) + at(-1.0, 1.0) + at(1.0, 1.0)) * 0.125, 1.0);
    }`)
  const grow = pass({ map: { value: null }, fine: { value: null }, texel: texel() }, `
    varying vec2 vUv; uniform sampler2D map; uniform sampler2D fine; uniform vec2 texel;
    vec3 at(float x, float y) { return texture2D(map, vUv + vec2(x, y) * texel).rgb; }
    void main() {
      vec3 c = at(0.0, 0.0) * 0.25
        + (at(-1.0, 0.0) + at(1.0, 0.0) + at(0.0, -1.0) + at(0.0, 1.0)) * 0.125
        + (at(-1.0, -1.0) + at(1.0, -1.0) + at(-1.0, 1.0) + at(1.0, 1.0)) * 0.0625;
      gl_FragColor = vec4(mix(texture2D(fine, vUv).rgb, c, ${SPREAD}), 1.0);
    }`)
  const final = pass({ map: { value: null }, glow: { value: null }, intensity: { value: 1 }, darkness: { value: 0 }, offset: { value: 0 } }, `
    #include <common>
    varying vec2 vUv; uniform sampler2D map; uniform sampler2D glow; uniform float intensity; uniform float darkness; uniform float offset;
    void main() {
      vec3 c = texture2D(map, vUv).rgb;
      vec3 g = texture2D(glow, vUv).rgb * intensity;
      c = c + g - min(c * g, 1.0);
      c *= smoothstep(0.8, offset * 0.799, distance(vUv, vec2(0.5)) * (darkness + offset));
      gl_FragColor = linearToOutputTexel(vec4(c, 1.0));
      gl_FragColor.rgb += (rand(gl_FragCoord.xy) - 0.5) / 255.0; // hides bands in dark skies
    }`)

  const quad = new THREE.Mesh(new THREE.BufferGeometry(), final)
  quad.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3))
  quad.geometry.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 2, 0, 0, 2]), 2))
  quad.frustumCulled = false
  const eye = new THREE.Camera()
  const size = new THREE.Vector2()

  const draw = (gl, material, from, to) => {
    quad.material = material
    if (from) {
      material.uniforms.map.value = from.texture
      material.uniforms.texel?.value.set(1 / from.width, 1 / from.height)
    }
    gl.setRenderTarget(to)
    gl.render(quad, eye)
  }

  return {
    bright, final,
    render(gl, scene, camera) {
      gl.getDrawingBufferSize(size)
      if (picture.width !== size.x || picture.height !== size.y) {
        picture.setSize(size.x, size.y)
        for (let i = 0, k = 4; i < LEVELS; i++, k *= 2) {
          const w = Math.max(1, Math.round(size.x / k))
          const h = Math.max(1, Math.round(size.y / k))
          down[i].setSize(w, h)
          up[i]?.setSize(w, h)
        }
      }
      gl.setRenderTarget(picture)
      gl.render(scene, camera)
      const { autoClear } = gl
      const shadows = gl.shadowMap.needsUpdate
      gl.autoClear = false // every pass covers its whole picture
      draw(gl, bright, picture, down[0])
      for (let i = 1; i < LEVELS; i++) draw(gl, shrink, down[i - 1], down[i])
      for (let i = LEVELS - 2; i >= 0; i--) {
        grow.uniforms.fine.value = down[i].texture
        draw(gl, grow, up[i + 1] ?? down[LEVELS - 1], up[i])
      }
      final.uniforms.map.value = picture.texture
      final.uniforms.glow.value = up[0].texture
      draw(gl, final, null, null)
      gl.autoClear = autoClear
      gl.shadowMap.needsUpdate = shadows
    },
    dispose() {
      for (const t of [picture, ...down, ...up]) t.dispose()
      for (const m of [bright, shrink, grow, final]) m.dispose()
      quad.geometry.dispose()
    },
  }
}

export default function Glow({ intensity, threshold, smoothing = 0.2, offset = 0.2, darkness, samples = 0 }) {
  const gl = useThree((s) => s.gl)
  const glow = useMemo(() => build(samples), [samples])
  useEffect(() => () => glow.dispose(), [glow])
  useLayoutEffect(() => {
    const own = gl.toneMapping
    gl.toneMapping = THREE.NoToneMapping
    return () => (gl.toneMapping = own)
  }, [gl])
  useLayoutEffect(() => {
    glow.bright.uniforms.threshold.value = threshold
    glow.bright.uniforms.smoothing.value = smoothing
    Object.assign(glow.final.uniforms.intensity, { value: intensity })
    Object.assign(glow.final.uniforms.offset, { value: offset })
    Object.assign(glow.final.uniforms.darkness, { value: darkness })
  }, [glow, intensity, threshold, smoothing, offset, darkness])
  useFrame(({ scene, camera }) => glow.render(gl, scene, camera), 1)
  return null
}
