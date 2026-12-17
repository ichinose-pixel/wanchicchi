/**
 * 3Dモデルがある子の一覧。scripts/dog3d/rig.py で骨と動きを付けた GLB。
 * まだモデルのない子は、これまでどおり写真で表示する。
 */
import type { Stage } from "../lib/types";

const MODELS: Record<string, number> = {
  shiba: require("../../assets/models/shiba.glb"),
};

export const modelFor = (dogId: string | null | undefined): number | null => (dogId && MODELS[dogId]) || null;

/** 成長段階ごとの大きさ（子犬のモデルを基準に拡大。おとなの柴犬で全長およそ 70cm） */
export const STAGE_SCALE: Record<Stage, number> = { 0: 0.85, 1: 1, 2: 1.3, 3: 1.6 };
