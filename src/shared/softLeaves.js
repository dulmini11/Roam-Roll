/**
 * Leaves are flat cards seen from both sides. Normally the far side turns black;
 * this lights both sides the same. lift: how much every leaf is lit as if facing the sky (0 to 1).
 */
export function softLeaves(material, lift = 0) {
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <normal_fragment_begin>',
      `#include <normal_fragment_begin>
      normal = normalize( mix( normalize( vNormal ), normalize( ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz ), ${lift.toFixed(2)} ) );`
    )
    // no shine: against the sun it washes the green out to grey
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <lights_fragment_end>',
      `#include <lights_fragment_end>
      reflectedLight.directSpecular = vec3( 0.0 );`
    )
  }
  material.customProgramCacheKey = () => `softLeaves${lift.toFixed(2)}`
  return material
}
