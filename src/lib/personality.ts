/**
 * おとなになる日に決まる性格。育て方（なでた・あそんだ・おさんぽ・しつけの割合）で変わる。
 * どれになっても良し悪しはない（罰ではなく、その子らしさ）。
 */
import type { Pet } from "./types";

export type PersonalityId = "amaenbo" | "yancha" | "ottori" | "orikou";

export const PERSONALITIES: Record<PersonalityId, { label: string; why: string; text: (name: string) => string; lines: string[] }> = {
  amaenbo: {
    label: "あまえんぼ",
    why: "たくさんなでてもらったから",
    text: (n) => `${n}は、そばにいるのが大好きなあまえんぼに育ちました。足もとでくっついて休むのがお気に入り。`,
    lines: ["そばにいてもいい？", "なでて〜", "ずっといっしょ！", "くっついてもいい？"],
  },
  yancha: {
    label: "やんちゃ",
    why: "たくさんあそんだから",
    text: (n) => `${n}は、元気いっぱいのやんちゃさんに育ちました。おもちゃを見ると走り出します。`,
    lines: ["あそぼ！あそぼ！", "ボールどこ？", "はしりたい！", "つかまえてみて！"],
  },
  ottori: {
    label: "おっとり",
    why: "いっしょにのんびり歩いたから",
    text: (n) => `${n}は、のんびりやさしいおっとりさんに育ちました。日なたでうとうとするのが好き。`,
    lines: ["ぽかぽかだね〜", "ゆっくりでいいよ", "おさんぽ、いく？", "ふわぁ…"],
  },
  orikou: {
    label: "おりこう",
    why: "しつけをがんばったから",
    text: (n) => `${n}は、ものおぼえのいいおりこうさんに育ちました。ほめてほしくて、自分から芸を見せてくれます。`,
    lines: ["みててね！", "おすわり、できるよ", "つぎは なにする？", "ほめて！"],
  },
};

/** 育て方の記録から性格を決める。回数の多さが違うので、1回あたりの重みをそろえて比べる */
export function decidePersonality(pet: Pet): PersonalityId {
  const c = pet.counts;
  const trickPractice = Object.values(pet.tricks).reduce((a, b) => a + (b ?? 0), 0);
  const score: [PersonalityId, number][] = [
    ["amaenbo", c.pet / 4 + c.treat / 3],
    ["yancha", c.play],
    ["ottori", c.walk * 1.2],
    ["orikou", trickPractice / 2],
  ];
  const best = score.reduce((a, b) => (b[1] > a[1] ? b : a));
  return best[1] > 0 ? best[0] : "ottori";
}
