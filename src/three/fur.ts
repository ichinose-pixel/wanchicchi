/**
 * 毛皮（シェル法）。体の表面を少しずつふくらませた殻を何枚も重ね、各層で毛の生えていない所を抜く。
 * 骨の動きは本体と同じ骨格を共有するので、毛も体と一緒に動く。
 */
import * as THREE from "three";
import { furStrands } from "./textures";

export type FurOptions = {
  /** 層の数（多いほどきれいで重い） */
  layers: number;
  /** 毛の長さ（モデルの単位。子犬の全長が 0.42） */
  length: number;
  /** 毛の細かさ（模様の画像に対する繰り返し回数） */
  density: number;
  /** モデルの全長 ÷ 0.42（顔や足先の毛を短くする場所を、モデルの大きさに合わせる）。省略時 1 */
  scale?: number;
};

export function addFur(body: THREE.SkinnedMesh, opt: FurOptions) {
  const src = body.material as THREE.MeshStandardMaterial;
  const shells: THREE.SkinnedMesh[] = [];
  for (let i = 1; i <= opt.layers; i++) {
    const h = i / opt.layers;
    const mat = new THREE.MeshStandardMaterial({ map: src.map, normalMap: src.normalMap, roughness: 1, metalness: 0 });
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uH = { value: h };
      shader.uniforms.uLen = { value: opt.length };
      shader.uniforms.uFur = { value: furStrands() };
      shader.uniforms.uDensity = { value: opt.density };
      shader.uniforms.uScale = { value: opt.scale ?? 1 };
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nuniform float uH;\nuniform float uLen;\nuniform float uScale;\nvarying float vFurK;")
        .replace(
          "#include <skinning_vertex>",
          `#include <skinning_vertex>
          // 表面から外へ。先ほど重みで垂れ、少し後ろ（しっぽの方）へなびく
          // 顔（目・鼻先）と足先は毛を短く。目鼻が埋もれないように（位置は子犬モデルの座標。前が +z、上が +y）
          vec3 pn = position / uScale;
          float face = smoothstep(0.125, 0.175, pn.z) * smoothstep(0.2, 0.26, pn.y);
          float muzzle = smoothstep(0.155, 0.185, pn.z);
          float paw = 1.0 - smoothstep(0.015, 0.05, pn.y);
          float lenK = 1.0 - max(max(face * 0.8, muzzle * 0.9), paw * 0.7);
          vFurK = lenK;
          transformed += normalize(objectNormal) * uLen * uH * lenK;
          transformed.y -= uLen * 0.45 * uH * uH;
          transformed.z -= uLen * 0.35 * uH;`,
        );
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", "#include <common>\nuniform float uH;\nuniform sampler2D uFur;\nuniform float uDensity;\nvarying float vFurK;")
        .replace(
          "#include <map_fragment>",
          `#include <map_fragment>
          float strand = texture2D(uFur, vMapUv * uDensity).r;
          // 先へ行くほど毛が少なくなる（細い毛先）
          if (strand < uH * 0.95 + 0.04 || vFurK < 0.25) discard;
          // 横から見る所（輪郭の近く）では外側の層を抜く。層が重なった薄い板のように見える（ペラペラ）のを防ぐ
          float facing = abs(dot(normalize(vNormal), normalize(vViewPosition)));
          if (uH > 0.2 + 1.6 * facing) discard;
          // 根元は少し暗く（毛のすき間の影）、毛先は少し明るい。差が大きいと毛の塊がうろこ状に見える
          diffuseColor.rgb *= mix(0.84, 1.04, uH);`,
        );
    };
    // 層ごとに違うのは uniform（uH）の値だけなので、シェーダーは全層で1つを共有する。
    // 層ごとに別のキーにすると、最初の1コマで14本の重いシェーダーをまとめてコンパイルすることになり、
    // iPhone の OpenGL ドライバーでは落ちる原因になりうる（three.js は uniform を材質ごとに持つので見た目は同じ）
    mat.customProgramCacheKey = () => `fur-${opt.scale ?? 1}`;
    const shell = new THREE.SkinnedMesh(body.geometry, mat);
    shell.bind(body.skeleton, body.bindMatrix);
    shell.position.copy(body.position);
    shell.quaternion.copy(body.quaternion);
    shell.scale.copy(body.scale);
    shell.frustumCulled = false;
    shell.castShadow = false;
    shell.receiveShadow = true;
    shell.raycast = () => {};
    shell.renderOrder = i;
    body.parent?.add(shell);
    shells.push(shell);
  }
  return shells;
}
