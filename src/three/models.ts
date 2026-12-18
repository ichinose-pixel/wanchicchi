/**
 * 3Dモデルがある子の一覧。段階ごとに別のモデルを用意できる（baby / young / adult）。
 * モデルは scripts/dog3d/rig.py で骨と動きを付けた GLB。骨の名前と動きはどの段階も同じなので、
 * ふるまい（brain.ts）は共通。その段階のモデルがなければ、手前の段階のモデルを大きくして使う。
 * 犬種ごとの大きさの違いは scale（柴犬を 1 とした全長の比）で合わせる。
 */
import type { Stage } from "../lib/types";

import { modelFor as pick, type DogModel, type ModelSet } from "./modelPick";

export type { DogModel, ModelKey, ModelSet } from "./modelPick";

const SHIBA: ModelSet = {
  baby: { src: require("../../assets/models/shiba.glb"), length: 0.42, adult: 0 },
  // おとな（Higgsfield で作ったモデルに scripts/dog3d/shiba_adult.json で骨を付けたもの）
  adult: { src: require("../../assets/models/shiba_adult.glb"), length: 0.7, adult: 1 },
};

// Higgsfield で作ったモデル（2026-12-17）に、scripts/dog3d/fit_bones.py で測った骨の位置（<犬種>.json）で骨と動きを付けたもの
const POODLE: ModelSet = {
  baby: { src: require("../../assets/models/poodle.glb"), length: 0.32, adult: 0, scale: 0.66 },
  adult: { src: require("../../assets/models/poodle_adult.glb"), length: 0.46, adult: 1, scale: 0.66 },
};

// ブラック＆タンのスムース（短毛）。胴が長いので背骨を1本多く（spine2）
const DACHSHUND: ModelSet = {
  baby: { src: require("../../assets/models/dachshund.glb"), length: 0.38, adult: 0, scale: 0.83, fur: 0 },
  adult: { src: require("../../assets/models/dachshund_adult.glb"), length: 0.58, adult: 1, scale: 0.83, fur: 0 },
};

const MODELS: Record<string, ModelSet> = {
  shiba: SHIBA,
  poodle: POODLE,
  dachshund: DACHSHUND,
};

/** その段階で使うモデル。その段階のモデルがなければ、近い段階のモデル */
export const modelFor = (dogId: string | null | undefined, stage: Stage = 0): DogModel | null => pick(dogId, stage, MODELS);

export { ADULT_SHAPE, growth } from "./growth";
