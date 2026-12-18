/**
 * 毛色の塗りかえ（シェーダーの差し込み）。モデルの色の明るさを、犬種の3色（暗・中・明）に置きかえる。
 * 目・鼻・口の中のようにとても暗い所は元の色のまま残す。
 */
import * as THREE from "three";

export const recolorUniforms = (ramp: [string, string, string]) => ({
  uRamp0: { value: new THREE.Color(ramp[0]) },
  uRamp1: { value: new THREE.Color(ramp[1]) },
  uRamp2: { value: new THREE.Color(ramp[2]) },
});

export const RECOLOR_DECL = "uniform vec3 uRamp0;\nuniform vec3 uRamp1;\nuniform vec3 uRamp2;";

/** map_fragment のあとに入れる（diffuseColor を塗りかえる） */
export const recolorChunk = `
  {
    float lum = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
    vec3 ramp = lum < 0.22 ? mix(uRamp0, uRamp1, smoothstep(0.02, 0.22, lum)) : mix(uRamp1, uRamp2, smoothstep(0.22, 0.62, lum));
    // とても暗い所（目・鼻）は、元の色のまま
    float keep = 1.0 - smoothstep(0.012, 0.04, lum);
    diffuseColor.rgb = mix(ramp, diffuseColor.rgb, keep);
  }
`;

/** ふつうの材質（体の表面）に塗りかえを付ける */
export function recolor(mat: THREE.Material, ramp: [string, string, string]) {
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (shader, renderer) => {
    prev?.call(mat, shader, renderer);
    Object.assign(shader.uniforms, recolorUniforms(ramp));
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${RECOLOR_DECL}`)
      .replace("#include <map_fragment>", `#include <map_fragment>\n${recolorChunk}`);
  };
  mat.customProgramCacheKey = () => `recolor-${ramp.join()}`;
}
