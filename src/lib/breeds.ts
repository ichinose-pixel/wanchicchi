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
  /** 画面の色（その子の毛色に合わせる） */
  tone: string;
  traits: DogTraits;
};

const DACHS: DogTraits = {
  ...DEFAULT_TRAITS,
  breedGuess: "ミニチュアダックスフンド",
  coatBase: "#A4572A",
  coatAccent: "#C9783F",
  coatThird: "#C9783F",
  pattern: "solid",
  earType: "floppy",
  muzzle: "long",
  fur: "fluffy",
  tail: "straight",
  sizeClass: "small",
  charmPoint: "長い胴と短い足、ふさふさの耳",
};

export const BREEDS: Breed[] = [
  {
    id: "shiba",
    label: "柴犬",
    catch: "まっすぐで、ちょっと頑固",
    blurb: "好奇心いっぱい。自分の気分を大事にするけれど、甘えるときは全力。",
    sex: "男の子",
    facts: [
      ["おとなの大きさ", "40cm前後"],
      ["性格", "マイペース"],
      ["毛", "ふかふかの二重"],
    ],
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
      ["おとなの大きさ", "25cm前後"],
      ["性格", "人なつっこい"],
      ["毛", "くるくる・抜けにくい"],
    ],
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
      ["おとなの大きさ", "胴長 35cm前後"],
      ["性格", "陽気・勇敢"],
      ["毛", "やわらかい長毛"],
    ],
    tone: "#A4572A",
    traits: DACHS,
  },
];

export const breedById = (id: string | null | undefined): Breed | null => BREEDS.find((b) => b.id === id) ?? null;

/** 前の版で選べた子（写真版の見本）や、写真から作った子は、いまの犬種に読みかえる */
export function normalizeBreed(id: string | null | undefined): BreedId {
  return breedById(id)?.id ?? "shiba";
}
