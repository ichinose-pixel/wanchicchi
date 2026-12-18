/**
 * 3Dモデルがある子の一覧。段階ごとに別のモデルを用意できる（baby / young / adult）。
 * モデルは scripts/dog3d/rig.py で骨と動きを付けた GLB。骨の名前と動きはどの段階も同じなので、
 * ふるまい（brain.ts）は共通。その段階のモデルがなければ、手前の段階のモデルを大きくして使う。
 * トイプードルとミニチュアダックスフンドは、専用のモデルが届くまで柴犬のモデルの形と色を変えて使う（look）。
 */
import type { Stage } from "../lib/types";

import { modelFor as pick, type DogModel, type Look, type ModelSet } from "./modelPick";

export type { DogModel, Look, ModelKey, ModelSet } from "./modelPick";

const SHIBA: ModelSet = {
  baby: { src: require("../../assets/models/shiba.glb"), length: 0.42, adult: 0 },
  // おとな（Higgsfield で作ったモデルに scripts/dog3d/shiba_adult.json で骨を付けたもの）
  adult: { src: require("../../assets/models/shiba_adult.glb"), length: 0.7, adult: 1 },
};

/** 仮：トイプードル（アプリコット。長くこまかい巻き毛、たれ耳、少し足長） */
export const POODLE: Look = {
  id: "poodle",
  ramp: ["#6E3F1E", "#B9773F", "#EBC08C"],
  fur: { length: 2.1, density: 2.4 },
  shape: { leg: 1.08, body: 0.9, head: 1.04 },
  ears: { length: 1.45, width: 0.72, thick: 0.34, curly: true },
};

/** 仮：ミニチュアダックスフンド（レッドのロングヘアード。胴長・短足、たれ耳） */
export const DACHSHUND: Look = {
  id: "dachshund",
  ramp: ["#3A1A0C", "#8E4520", "#D08A4E"],
  fur: { length: 0.45, density: 1.4 },
  shape: { leg: 0.55, body: 1.55, neck: 1.1, head: 1.0 },
  ears: { length: 1.6, width: 0.78, thick: 0.13 },
};

const withLook = (set: ModelSet, look: Look): ModelSet =>
  Object.fromEntries(Object.entries(set).map(([k, m]) => [k, { ...m!, look }])) as ModelSet;

const MODELS: Record<string, ModelSet> = {
  shiba: SHIBA,
  poodle: withLook(SHIBA, POODLE),
  dachshund: withLook(SHIBA, DACHSHUND),
};

/** その段階で使うモデル。その段階のモデルがなければ、近い段階のモデル */
export const modelFor = (dogId: string | null | undefined, stage: Stage = 0): DogModel | null => pick(dogId, stage, MODELS);

export { ADULT_SHAPE, growth } from "./growth";
