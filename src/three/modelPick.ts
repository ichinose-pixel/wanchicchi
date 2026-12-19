/** 段階ごとのモデルの選び方（テストできるよう、モデルの読み込みと切り離す） */
import type { Stage } from "../lib/types";
import type { CoatBands } from "./coat";

export type ModelKey = "baby" | "young" | "adult";

export type DogModel = {
  /** GLB（require の戻り値、または端末に保存した GLB の file:// URI） */
  src: number | string;
  /** モデルの全長（鼻先からおしりまで、モデルの単位＝メートル）。rig.py の設定の length と同じ */
  length: number;
  /** モデルの体つきのおとならしさ（子犬のモデルは 0、おとなのモデルは 1） */
  adult: number;
  key: ModelKey;
  /** 犬種ごとの大きさ（柴犬を 1 とした全長の比。トイプードルは小さく、ダックスフンドは少し小さい） */
  scale?: number;
  /** 毛の長さ（ふだんの何倍か。短毛の犬種は小さく） */
  fur?: number; // 毛の長さの倍率。0 で毛の層なし
  /** 毛色の塗り替え（写真から）に使う、模様の明るさの区切り（coat.ts） */
  coat?: CoatBands;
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

