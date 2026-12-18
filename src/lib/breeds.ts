/**
 * むかえられる犬種。どの子も3Dで暮らす（写真での表示はしない）。
 * 2Dの絵（ミニゲームなど）には traits を使う。3Dのモデルは src/three/models.ts。
 */
import { DEFAULT_TRAITS, PRESETS } from "./defaults";
import type { DogTraits } from "./types";

export type BreedId = "shiba" | "poodle" | "dachshund";
export type Breed = {
  id: BreedId;
  label: string;
  /** ひとことの紹介（むかえる画面） */
  catch: string;
  blurb: string;
  sex: "男の子" | "女の子";
  /** 性格や体つきのめやす（むかえる画面に3つ並べる） */
  facts: [string, string][];
  /** 肩までの高さの比（柴犬が 1）。背くらべに使う */
  height: number;
  /** 画面の色（その子の毛色に合わせる） */
  tone: string;
  traits: DogTraits;
};

const DACHS: DogTraits = {
  ...DEFAULT_TRAITS,
  breedGuess: "ミニチュアダックスフンド",
  coatBase: "#2B2320",
  coatAccent: "#B8743A",
  coatThird: "#B8743A",
  pattern: "tricolor",
  earType: "floppy",
  muzzle: "long",
  fur: "smooth",
  tail: "straight",
  sizeClass: "small",
  charmPoint: "長い胴と短い足、まゆげの模様",
};

export const BREEDS: Breed[] = [
  {
    id: "shiba",
    label: "柴犬",
    catch: "まっすぐで、ちょっと頑固",
    blurb: "好奇心いっぱい。自分の気分を大事にするけれど、甘えるときは全力。",
    sex: "男の子",
    facts: [
      ["おとなの大きさ", "体高 38cm前後"],
      ["性格", "マイペース"],
      ["毛", "ふかふかの二重"],
    ],
    height: 1,
    tone: "#D9893F",
    traits: DEFAULT_TRAITS,
  },
  {
    id: "poodle",
    label: "トイプードル",
    catch: "人が大好き、くるくるの巻き毛",
    blurb: "かしこくて覚えが早い。ずっとそばにいたがる甘えんぼう。",
    sex: "女の子",
    facts: [
      ["おとなの大きさ", "体高 25cm前後"],
      ["性格", "人なつっこい"],
      ["毛", "くるくる・抜けにくい"],
    ],
    height: 0.68,
    tone: "#C98A55",
    traits: PRESETS.find((p) => p.label === "トイプードル")!.traits,
  },
  {
    id: "dachshund",
    label: "ミニチュアダックスフンド",
    catch: "長い胴で、とことこ歩く",
    blurb: "陽気で好奇心旺盛。においをかぐのが大好きで、おでかけが得意。",
    sex: "男の子",
    facts: [
      ["おとなの大きさ", "体高 20cm前後"],
      ["性格", "陽気・勇敢"],
      ["毛", "つやつやの短毛（ブラック＆タン）"],
    ],
    height: 0.55,
    tone: "#3A2A22",
    traits: DACHS,
  },
];

/** 犬種ごとの体高の比（知らない犬種は柴犬と同じ） */
export const heightOf = (id: string | null | undefined) => breedById(id)?.height ?? 1;

export const breedById = (id: string | null | undefined): Breed | null => BREEDS.find((b) => b.id === id) ?? null;

/** 前の版で選べた子（写真版の見本）や、写真から作った子は、いまの犬種に読みかえる */
export function normalizeBreed(id: string | null | undefined): BreedId {
  return breedById(id)?.id ?? "shiba";
}
