/** 段階ごとのモデルの選び方（テストできるよう、モデルの読み込みと切り離す） */
import type { Stage } from "../lib/types";

export type ModelKey = "baby" | "young" | "adult";

export type DogModel = {
  /** GLB（require の戻り値） */
  src: number;
  /** モデルの全長（鼻先からおしりまで、モデルの単位＝メートル）。rig.py の設定の length と同じ */
  length: number;
  /** モデルの体つきのおとならしさ（子犬のモデルは 0、おとなのモデルは 1） */
  adult: number;
  key: ModelKey;
};

export type ModelSet = Partial<Record<ModelKey, Omit<DogModel, "key">>>;

/** 段階ごとに使いたいモデルの順（あかちゃん・子犬は baby、やんちゃ期は young、おとなは adult） */
const WANT: Record<Stage, ModelKey[]> = {
  0: ["baby", "young", "adult"],
  1: ["baby", "young", "adult"],
  2: ["young", "baby", "adult"],
  3: ["adult", "young", "baby"],
};

/** その段階で使うモデル。その段階のモデルがなければ、近い段階のモデル */
export function modelFor(dogId: string | null | undefined, stage: Stage = 0, models: Record<string, ModelSet>): DogModel | null {
  const set = dogId ? models[dogId] : undefined;
  if (!set) return null;
  for (const key of WANT[stage]) {
    const m = set[key];
    if (m) return { ...m, key };
  }
  return null;
}

