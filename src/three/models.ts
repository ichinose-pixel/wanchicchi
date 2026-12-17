/**
 * 3Dモデルがある子の一覧と、成長による体つきの変化。
 * モデルは scripts/dog3d/rig.py で骨と動きを付けた GLB（子犬の姿）。
 * まだモデルのない子は、これまでどおり写真で表示する。
 */

const MODELS: Record<string, number> = {
  shiba: require("../../assets/models/shiba.glb"),
};

export const modelFor = (dogId: string | null | undefined): number | null => (dogId && MODELS[dogId]) || null;

export { ADULT_SHAPE, growth } from "./growth";
