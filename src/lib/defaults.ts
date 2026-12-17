import type { DogTraits } from "./types";

export const DEFAULT_TRAITS: DogTraits = {
  isDog: true,
  breedGuess: "柴犬",
  coatBase: "#D9893F",
  coatAccent: "#FFF6EA",
  coatThird: "#FFF6EA",
  pattern: "chest",
  earType: "erect",
  muzzle: "medium",
  fur: "smooth",
  tail: "curled",
  eyeColor: "#2B1B12",
  noseColor: "#2B1B12",
  sizeClass: "medium",
  charmPoint: "くるんと巻いたしっぽ",
};

/** 見本の子たち（写真なしでも試せるように） */
export const PRESETS: { label: string; traits: DogTraits }[] = [
  { label: "柴犬", traits: DEFAULT_TRAITS },
  {
    label: "トイプードル",
    traits: { ...DEFAULT_TRAITS, breedGuess: "トイプードル", coatBase: "#B8733E", coatAccent: "#C98A55", coatThird: "#C98A55", pattern: "solid", earType: "floppy", muzzle: "medium", fur: "curly", tail: "short", sizeClass: "small", charmPoint: "もこもこの巻き毛" },
  },
  {
    label: "ビーグル",
    traits: { ...DEFAULT_TRAITS, breedGuess: "ビーグル", coatBase: "#2E2420", coatAccent: "#FFFFFF", coatThird: "#C7803F", pattern: "tricolor", earType: "floppy", muzzle: "long", fur: "smooth", tail: "straight", charmPoint: "大きな垂れ耳" },
  },
  {
    label: "ポメラニアン",
    traits: { ...DEFAULT_TRAITS, breedGuess: "ポメラニアン", coatBase: "#F0A64E", coatAccent: "#F8C57E", coatThird: "#F8C57E", pattern: "solid", earType: "erect", muzzle: "short", fur: "fluffy", tail: "curled", sizeClass: "small", charmPoint: "ふわふわの胸毛" },
  },
  {
    label: "ゴールデン",
    traits: { ...DEFAULT_TRAITS, breedGuess: "ゴールデン・レトリバー", coatBase: "#E3B169", coatAccent: "#F2D29E", coatThird: "#F2D29E", pattern: "solid", earType: "floppy", muzzle: "long", fur: "fluffy", tail: "straight", sizeClass: "large", charmPoint: "やさしいたれ目" },
  },
  {
    label: "ボーダーコリー",
    traits: { ...DEFAULT_TRAITS, breedGuess: "ボーダー・コリー", coatBase: "#1F1A1A", coatAccent: "#FFFFFF", coatThird: "#FFFFFF", pattern: "mask", earType: "semi", muzzle: "long", fur: "fluffy", tail: "straight", charmPoint: "おでこの白いライン" },
  },
];

export const COAT_COLORS = ["#1F1A1A", "#4A3328", "#7A4A2A", "#B8733E", "#D9893F", "#E3B169", "#F2D29E", "#FFF6EA", "#9A9A9A", "#C7803F"];
