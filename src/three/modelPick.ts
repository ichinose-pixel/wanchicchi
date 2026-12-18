/** 段階ごとのモデルの選び方（テストできるよう、モデルの読み込みと切り離す） */
import type { Stage } from "../lib/types";

export type ModelKey = "baby" | "young" | "adult";

/**
 * 犬種ごとの見た目の調整。その犬種のモデルが届くまで、ほかの犬種のモデルを借りて形と色を変える。
 * （モデルが届いたら look を外して、その犬種の GLB を指せばよい）
 */
export type Look = {
  id: string;
  /** 毛色：明るさに応じて [暗いところ, 中間, 明るいところ] の色に塗りかえる（目や鼻の黒はそのまま） */
  ramp?: [string, string, string];
  /** 毛の長さ・細かさ（ふだんの何倍か） */
  fur?: { length?: number; density?: number };
  /** 体つき（ふだんの何倍か） */
  shape?: { leg?: number; body?: number; neck?: number; head?: number };
  /** 耳：0 で立ち耳、1 でたれ耳。scale は耳の大きさ */
  /**
   * たれ耳。元の立ち耳を頭の中に小さくしまい、かわりに頭からぶら下がる耳をつける。
   * 大きさは左右の耳の付け根の間の長さに対する割合。curly は巻き毛（でこぼこ）
   */
  ears?: { length: number; width: number; thick: number; curly?: boolean };
};

export type DogModel = {
  /** GLB（require の戻り値） */
  src: number;
  /** モデルの全長（鼻先からおしりまで、モデルの単位＝メートル）。rig.py の設定の length と同じ */
  length: number;
  /** モデルの体つきのおとならしさ（子犬のモデルは 0、おとなのモデルは 1） */
  adult: number;
  key: ModelKey;
  look?: Look;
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

