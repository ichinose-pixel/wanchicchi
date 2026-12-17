/**
 * 3Dモデルがある子の一覧。段階ごとに別のモデルを用意できる（baby / young / adult）。
 * モデルは scripts/dog3d/rig.py で骨と動きを付けた GLB。骨の名前と動きはどの段階も同じなので、
 * ふるまい（brain.ts）は共通。その段階のモデルがなければ、手前の段階のモデルを大きくして使う。
 * まだモデルのない子は、これまでどおり写真で表示する。
 */
import type { Stage } from "../lib/types";

import { modelFor as pick, type DogModel, type ModelSet } from "./modelPick";

export type { DogModel, ModelKey, ModelSet } from "./modelPick";

const MODELS: Record<string, ModelSet> = {
  shiba: {
    baby: { src: require("../../assets/models/shiba.glb"), length: 0.42, adult: 0 },
    // おとな（Higgsfield で作ったモデルに scripts/dog3d/shiba_adult.json で骨を付けたもの）
    adult: { src: require("../../assets/models/shiba_adult.glb"), length: 0.7, adult: 1 },
  },
};

/** その段階で使うモデル。その段階のモデルがなければ、近い段階のモデル */
export const modelFor = (dogId: string | null | undefined, stage: Stage = 0): DogModel | null => pick(dogId, stage, MODELS);

export { ADULT_SHAPE, growth } from "./growth";
