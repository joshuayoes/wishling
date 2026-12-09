import * as THREE from 'three';

/**
 * A warm glow around Pip's silhouette (a "rim light"), done inside Pip's own body material
 * instead of an extra light or a post effect: faces turned away from the camera brighten
 * toward peach. One material, a few shader instructions, no extra draw.
 */
export type PipRimUniforms = {
  uRimColor: { value: THREE.Color };
  /** 0 = off (a dead or very sad Pip loses its glow), ~0.36 = healthy. */
  uRimStrength: { value: number };
};

export const PIP_RIM_STRENGTH = 0.36;

export function createPipRimUniforms(): PipRimUniforms {
  return { uRimColor: { value: new THREE.Color('#ffdcb4') }, uRimStrength: { value: PIP_RIM_STRENGTH } };
}
const RIM_POWER = '2.6';

export function attachPipRim(material: THREE.MeshLambertMaterial, uniforms: PipRimUniforms): void {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uRimColor = uniforms.uRimColor;
    shader.uniforms.uRimStrength = uniforms.uRimStrength;
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform vec3 uRimColor;\nuniform float uRimStrength;'
      )
      .replace(
        '#include <opaque_fragment>',
        [
          '{',
          '  float facing = clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0);',
          `  float rim = pow(1.0 - facing, ${RIM_POWER});`,
          '  outgoingLight += uRimColor * rim * uRimStrength;',
          '}',
          '#include <opaque_fragment>',
        ].join('\n')
      );
  };
  // Keep Pip's program separate from the yard's plain Lambert materials.
  material.customProgramCacheKey = () => 'pip-rim';
  material.needsUpdate = true;
}
