/**
 * 写真から作った子の見た目の決め方（テストできるよう、画面や3Dの読み込みと切り離す）。
 * 段階1：犬種モデルを写真の毛色に塗り替える。段階2：専用モデルができていれば、それを使う。
 */
import type { BreedId } from "./breeds";
import { luminance } from "./color";
import type { DogTraits, Pet } from "./types";
import { coatFromTraits, type Coat } from "../three/coat";
import type { DogModel } from "../three/modelPick";

/**
 * 写真の特徴から、塗り替えのもとにする犬種モデルを選ぶ。
 * 巻き毛 → トイプードル。短毛で地色が濃い → ダックスフンド。それ以外 → 柴犬。
 * ダックスフンドのモデルは地色が黒く、目と鼻を塗り分けられないので、明るい毛色には使わない。
 */
export function baseBreedFor(t: Pick<DogTraits, "fur" | "coatBase" | "earType">): BreedId {
  if (t.fur === "curly") return "poodle";
  if (t.fur === "smooth" && luminance(t.coatBase) < 0.3) return "dachshund";
  return "shiba";
}

/** その段階で見せるモデル。専用モデルが端末にあり「使う」になっていれば、その GLB（大きさ・毛は犬種モデルのもの） */
export function petModel(pet: Pick<Pet, "custom">, base: DogModel | null): DogModel | null {
  if (!base) return null;
  const c = pet.custom;
  if (c && c.status === "done" && c.use && c.uri) return { ...base, src: c.uri, coat: undefined };
  return base;
}

/** 塗り替える色（写真から作った子で、モデルに区切りがあるとき）。専用モデルはそのままの色 */
export function petCoat(pet: Pick<Pet, "photo" | "traits">, model: DogModel | null): Coat | null {
  if (!pet.photo || !model?.coat) return null;
  return coatFromTraits(pet.traits, model.coat);
}
