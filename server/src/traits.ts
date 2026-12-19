import { z } from "zod";

const hex = z.string().describe("#RRGGBB 形式の色");

/** 写真から読み取る犬の見た目の特徴。アプリ側 src/lib/types.ts の DogTraits と同じ形。 */
export const DogTraitsSchema = z.object({
  isDog: z.boolean().describe("写真に犬がはっきり写っているか"),
  hasPerson: z.boolean().describe("人の顔や体（手だけなど小さな一部を除く）が写っているか"),
  inappropriate: z.boolean().describe("暴力・性的・残酷な内容、または動物が傷ついている様子など、子ども向けアプリに不適切な写真か"),
  breedGuess: z.string().describe("推定犬種（日本語、ミックスなら『〇〇系ミックス』）"),
  coatBase: hex.describe("体の大部分の毛色"),
  coatAccent: hex.describe("2番目に目立つ毛色（白い胸元、タンの眉など）。なければ coatBase に近い色"),
  coatThird: hex.describe("3色目（トライカラーの場合）。なければ coatAccent と同じ"),
  pattern: z.enum(["solid", "chest", "mask", "saddle", "spots", "tricolor"]).describe(
    "solid=単色, chest=胸元と足先が別色, mask=顔の中心が別色, saddle=背中だけ濃い色, spots=ぶち, tricolor=3色",
  ),
  earType: z.enum(["floppy", "erect", "semi"]).describe("floppy=垂れ耳, erect=立ち耳, semi=半立ち/折れ耳"),
  muzzle: z.enum(["short", "medium", "long"]).describe("マズルの長さ"),
  fur: z.enum(["smooth", "fluffy", "curly"]).describe("毛質"),
  tail: z.enum(["curled", "straight", "short"]).describe("しっぽの形"),
  eyeColor: hex,
  noseColor: hex,
  sizeClass: z.enum(["small", "medium", "large"]).describe("成犬時の体格"),
  charmPoint: z.string().describe("この子らしい見た目のチャームポイントを1文（日本語、25字以内）"),
});

export type DogTraits = z.infer<typeof DogTraitsSchema>;
