/**
 * 毛色の塗り替え（「写真から」の段階1）。
 *
 * 犬種モデルの模様の画像を、明るさで「濃い所・地色・明るい所」の3つに分け、それぞれを写真から読み取った色に置き換える。
 * 毛の筋や陰影は、元の明るさの細かい違いをそのまま残す。目と鼻（ほぼ黒）は塗らない（濃い地色の犬種を除く）。
 * 計算はシェーダーの中だけで行い、模様の画像は書き換えない（毎回の費用なし・端末の中だけ）。
 */
import * as THREE from "three";
import type { DogTraits } from "../lib/types";

/** モデルの模様の明るさの区切り（three.js の線形の明るさ）。犬種モデルごとに測った値（tests/coat.test.ts） */
export type CoatBands = {
  /** 濃い所 → 地色に切り替わる明るさ（始まり・終わり） */
  dark: [number, number];
  /** 地色 → 明るい所に切り替わる明るさ */
  light: [number, number];
  /** 各帯のふつうの明るさ（毛の筋を残すための基準） */
  ref: [number, number, number];
  /** 地色がどの帯か（0 濃い・1 中間）。ダックスフンドは黒が地色なので 0 */
  main: 0 | 1;
  /** これより暗い所（目・鼻）は塗らない。地色が黒いモデルでは 0 */
  keepBelow: number;
  /**
   * 明るい所を「色の薄さ」でも分ける（彩度がこの範囲より低いほど明るい所）。柴の裏白は白っぽく、赤毛は明るくても色が濃いので、
   * 明るさだけだと日の当たった背中まで白くなる。省くと明るさだけで分ける
   */
  sat?: [number, number];
};

/** 塗る色（濃い所・地色・明るい所）。#RRGGBB */
export type Coat = { dark: string; mid: string; light: string };

const lum = (hex: string) => {
  const c = new THREE.Color(hex); // 線形にして比べる
  return 0.299 * c.r + 0.587 * c.g + 0.114 * c.b;
};

/**
 * 写真から読み取った3色を、モデルの3つの帯に割り当てる。
 * 地色（coatBase）はモデルの地色の帯へ。残りの色は、地色より暗いものを濃い所、明るいものを明るい所へ。
 * 足りない帯は地色の濃淡で埋める（白い差し色しかない犬で、背中の濃い所まで白くならないように）。単色の犬は全部を地色の濃淡にする。
 */
export function coatFromTraits(t: Pick<DogTraits, "coatBase" | "coatAccent" | "coatThird" | "pattern">, bands: CoatBands): Coat {
  const shadeOf = (c: string) => "#" + new THREE.Color(c).multiplyScalar(0.55).getHexString();
  const tintOf = (c: string, k = 0.35) => "#" + new THREE.Color(c).lerp(new THREE.Color("#ffffff"), k).getHexString();
  if (t.pattern === "solid") return { dark: shadeOf(t.coatBase), mid: t.coatBase, light: tintOf(t.coatBase) };
  const bl = lum(t.coatBase);
  const others = [t.coatAccent, t.coatThird].filter((c) => c && c.toLowerCase() !== t.coatBase.toLowerCase());
  const darker = others.filter((c) => lum(c) < bl).sort((x, y) => lum(x) - lum(y))[0];
  const lighter = others.filter((c) => lum(c) >= bl).sort((x, y) => lum(y) - lum(x))[0];
  if (bands.main === 0) {
    // 地色が濃い帯のモデル（ダックスフンド）：地色を濃い所に、明るい差し色を中間（タンの所）に、さらに明るくした色を明るい所に
    const tan = lighter ?? tintOf(t.coatBase, 0.45);
    return { dark: t.coatBase, mid: tan, light: tintOf(tan, 0.4) };
  }
  return { dark: darker ?? shadeOf(t.coatBase), mid: t.coatBase, light: lighter ?? tintOf(t.coatBase) };
}

const GLSL = `
  {
    float coatL = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
    float toMid = smoothstep(uCoatDark.x, uCoatDark.y, coatL);
    float toLight = smoothstep(uCoatLight.x, uCoatLight.y, coatL);
    float wD = 1.0 - toMid;
    float coatMx = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b));
    float coatS = (coatMx - min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b))) / max(coatMx, 1e-4);
    float pale = uCoatSat.y > 0.0 ? 1.0 - smoothstep(uCoatSat.x, uCoatSat.y, coatS) : 1.0;
    float wL = min(toLight * pale, 1.0 - wD);
    float wM = max(0.0, 1.0 - wD - wL);
    // 帯ごとの基準の明るさとの比で、毛の筋や陰影を残す（やりすぎないよう 0.6 乗）
    float refL = wD * uCoatRef.x + wM * uCoatRef.y + wL * uCoatRef.z;
    float detail = clamp(pow(coatL / max(refL, 1e-4), 0.6), 0.55, 1.5);
    vec3 coat = (wD * uCoatColD + wM * uCoatColM + wL * uCoatColL) * detail;
    float paint = smoothstep(uCoatKeep, uCoatKeep * 2.5 + 1e-4, coatL);
    diffuseColor.rgb = mix(diffuseColor.rgb, coat, paint * uCoatAmount);
  }
`;

type Shaderish = { uniforms: Record<string, { value: unknown }>; fragmentShader: string };

/**
 * 材質に塗り替えを足す（元の onBeforeCompile があれば、その後に）。
 * 模様の画像を読んだ直後（map_fragment）に色を置き換えるので、毛の殻（fur.ts）にも同じように効く。
 */
export function applyCoat(mat: THREE.Material, coat: Coat, bands: CoatBands, amount = 1) {
  const prev = mat.onBeforeCompile.bind(mat);
  const prevKey = mat.customProgramCacheKey.bind(mat);
  mat.onBeforeCompile = (shader, renderer) => {
    prev(shader, renderer);
    const s = shader as unknown as Shaderish;
    s.uniforms.uCoatDark = { value: new THREE.Vector2(...bands.dark) };
    s.uniforms.uCoatLight = { value: new THREE.Vector2(...bands.light) };
    s.uniforms.uCoatRef = { value: new THREE.Vector3(...bands.ref) };
    s.uniforms.uCoatColD = { value: new THREE.Color(coat.dark) };
    s.uniforms.uCoatColM = { value: new THREE.Color(coat.mid) };
    s.uniforms.uCoatColL = { value: new THREE.Color(coat.light) };
    s.uniforms.uCoatKeep = { value: bands.keepBelow };
    s.uniforms.uCoatSat = { value: new THREE.Vector2(...(bands.sat ?? [0, 0])) };
    s.uniforms.uCoatAmount = { value: amount };
    s.fragmentShader = s.fragmentShader
      .replace(
        "#include <common>",
        "#include <common>\nuniform vec2 uCoatDark;\nuniform vec2 uCoatLight;\nuniform vec3 uCoatRef;\nuniform vec3 uCoatColD;\nuniform vec3 uCoatColM;\nuniform vec3 uCoatColL;\nuniform float uCoatKeep;\nuniform vec2 uCoatSat;\nuniform float uCoatAmount;",
      )
      .replace("#include <map_fragment>", `#include <map_fragment>\n${GLSL}`);
  };
  // 毛のやわらかい光り（sheen）は暖色の明るい光なので、黒や濃い色の犬では銀色の膜のように浮く。地色の明るさに合わせて弱める
  const phys = mat as THREE.MeshPhysicalMaterial;
  if (phys.isMeshPhysicalMaterial) {
    const k = THREE.MathUtils.clamp(lum(coat.mid) * 4, 0.12, 1);
    phys.sheen *= k;
    phys.sheenColor.lerp(new THREE.Color(coat.mid).lerp(new THREE.Color("#ffffff"), 0.5), 0.6);
  }
  // 塗り替えのある材質は別のシェーダーになる（色は uniform なので、色が違ってもシェーダーは共有）
  mat.customProgramCacheKey = () => `${prevKey()}|coat`;
  mat.needsUpdate = true;
}
