/**
 * 3Dモデルがある子の一覧。段階ごとに別のモデルを用意できる（baby / young / adult）。
 * モデルは scripts/dog3d/rig.py で骨と動きを付けた GLB。骨の名前と動きはどの段階も同じなので、
 * ふるまい（brain.ts）は共通。その段階のモデルがなければ、手前の段階のモデルを大きくして使う。
 * 犬種ごとの大きさの違いは scale（柴犬を 1 とした全長の比）で合わせる。
 */
import type { Stage } from "../lib/types";

import type { CoatBands } from "./coat";
import { modelFor as pick, type DogModel, type ModelSet } from "./modelPick";

// 模様の明るさの区切り（毛色の塗り替え用。模様の画像の明るさの分布から決めた値。coat.ts）
const SHIBA_COAT: CoatBands = { dark: [0.1, 0.16], light: [0.3, 0.45], ref: [0.09, 0.22, 0.55], main: 1, keepBelow: 0.025, sat: [0.35, 0.5] };
const SHIBA_ADULT_COAT: CoatBands = { dark: [0.12, 0.19], light: [0.35, 0.5], ref: [0.1, 0.28, 0.62], main: 1, keepBelow: 0.025, sat: [0.35, 0.5] };
const POODLE_COAT: CoatBands = { dark: [0.18, 0.26], light: [0.46, 0.58], ref: [0.15, 0.35, 0.52], main: 1, keepBelow: 0.03 };
const POODLE_ADULT_COAT: CoatBands = { dark: [0.12, 0.2], light: [0.44, 0.56], ref: [0.1, 0.29, 0.5], main: 1, keepBelow: 0.03 };
const DACHS_COAT: CoatBands = { dark: [0.03, 0.07], light: [0.3, 0.45], ref: [0.008, 0.12, 0.5], main: 0, keepBelow: 0 };

export type { DogModel, ModelKey, ModelSet } from "./modelPick";

const SHIBA: ModelSet = {
  baby: { src: require("../../assets/models/shiba.glb"), length: 0.42, adult: 0, coat: SHIBA_COAT },
  // おとな（Higgsfield で作ったモデルに scripts/dog3d/shiba_adult.json で骨を付けたもの）
  adult: { src: require("../../assets/models/shiba_adult.glb"), length: 0.7, adult: 1, coat: SHIBA_ADULT_COAT },
};

// Higgsfield で作ったモデル（2026-12-17）に、scripts/dog3d/fit_bones.py で測った骨の位置（<犬種>.json）で骨と動きを付けたもの
const POODLE: ModelSet = {
  baby: { src: require("../../assets/models/poodle.glb"), length: 0.32, adult: 0, scale: 0.66, coat: POODLE_COAT },
  adult: { src: require("../../assets/models/poodle_adult.glb"), length: 0.46, adult: 1, scale: 0.66, coat: POODLE_ADULT_COAT },
};

// ブラック＆タンのスムース（短毛）。胴が長いので背骨を1本多く（spine2）
const DACHSHUND: ModelSet = {
  baby: { src: require("../../assets/models/dachshund.glb"), length: 0.38, adult: 0, scale: 0.83, fur: 0, coat: DACHS_COAT },
  adult: { src: require("../../assets/models/dachshund_adult.glb"), length: 0.58, adult: 1, scale: 0.83, fur: 0, coat: DACHS_COAT },
};

const MODELS: Record<string, ModelSet> = {
  shiba: SHIBA,
  poodle: POODLE,
  dachshund: DACHSHUND,
};

/** その段階で使うモデル。その段階のモデルがなければ、近い段階のモデル */
export const modelFor = (dogId: string | null | undefined, stage: Stage = 0): DogModel | null => pick(dogId, stage, MODELS);

export { ADULT_SHAPE, growth } from "./growth";
