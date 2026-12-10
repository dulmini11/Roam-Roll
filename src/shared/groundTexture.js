import * as THREE from 'three'

/**
 * Photo-textured ground material, laid out in world metres (so it never stretches, whatever the
 * shape of the mesh). A second, larger copy is blended in so the repeat doesn't show from above.
 */
export function groundMaterial(map, { size = 8, color = '#ffffff', roughness = 0.95 } = {}) {
  map.wrapS = map.wrapT = THREE.RepeatWrapping
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 8
  const m = new THREE.MeshStandardMaterial({ map, color, roughness })
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vGround;')
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        vec4 groundPos = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          groundPos = instanceMatrix * groundPos;
        #endif
        vGround = (modelMatrix * groundPos).xz / ${size.toFixed(2)};`
      )
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vGround;')
      .replace(
        '#include <map_fragment>',
        'diffuseColor *= mix(texture2D(map, vGround), texture2D(map, vGround.yx * 0.23 + 0.37), 0.45);'
      )
  }
  m.customProgramCacheKey = () => `ground-${size}`
  return m
}
