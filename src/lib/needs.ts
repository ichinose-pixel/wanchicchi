/**
 * 「ようす」（4つのステータス）の説明と、いまいちばんしてほしいお世話。
 * 画面ではアイコンだけに頼らず、名前・意味・減るとどうなるか・どう上げるかを、ここの文で見せる。
 */
import type { ActionId } from "./game";
import type { Pet, Stats } from "./types";

export type StatKey = keyof Stats;

export type StatInfo = {
  key: StatKey;
  label: string;
  /** 何を表しているか */
  means: string;
  /** どうすると減るか */
  drops: string;
  /** 少ないとどうなるか */
  low: string;
  /** 上げる方法（ボタンにする） */
  raise: { id: ActionId; label: string }[];
  color: string;
};

export const STATS: StatInfo[] = [
  {
    key: "hunger",
    label: "おなか",
    means: "おなかがどれだけ満たされているか",
    drops: "時間とともに減ります（夜は眠っているので、ゆっくり）。あそぶ・おさんぽでも減ります",
    low: "少ないと、元気がなくなって、さみしそうにします",
    raise: [
      { id: "feed", label: "ごはん" },
      { id: "treat", label: "おやつ" },
    ],
    color: "#F28C3B",
  },
  {
    key: "happy",
    label: "ごきげん",
    means: "どれだけ楽しく、満たされた気持ちか",
    drops: "かまってあげない時間が続くと、少しずつ下がります",
    low: "少ないと、しょんぼりして、あまり近よってこなくなります",
    raise: [
      { id: "pet", label: "なでる" },
      { id: "play", label: "あそぶ" },
      { id: "walk", label: "おさんぽ" },
    ],
    color: "#EF5D7E",
  },
  {
    key: "clean",
    label: "きれい",
    means: "体や毛がどれだけきれいか",
    drops: "毎日少しずつ。おさんぽ・おでかけのあとは、ぐっと下がります",
    low: "少ないと、体をかいたり、ぶるぶるしたりします",
    raise: [{ id: "bath", label: "おふろ" }],
    color: "#3FA7DC",
  },
  {
    key: "energy",
    label: "げんき",
    means: "体を動かす力が、どれだけ残っているか",
    drops: "あそぶ・おさんぽ・おでかけで使います",
    low: "少ないと、あそびやおさんぽをいやがります。夜は自然に眠って回復します",
    raise: [{ id: "sleep", label: "ねんね" }],
    color: "#7E6CE8",
  },
];

export const statInfo = (k: StatKey) => STATS.find((s) => s.key === k)!;

/** これを下回ったら「してほしいこと」として知らせる */
export const LOW = 35;

export type Need = { stat: StatKey; action: ActionId; text: string };

/** いまいちばん足りないもの（なければ null） */
export function topNeed(pet: Pet): Need | null {
  if (pet.sleeping) return null;
  const order: [StatKey, number][] = (Object.keys(pet.stats) as StatKey[]).map((k) => [k, pet.stats[k]]);
  order.sort((a, b) => a[1] - b[1]);
  const [k, v] = order[0];
  if (v >= LOW) return null;
  const text: Record<StatKey, string> = {
    hunger: "おなかがすいたみたい",
    happy: "かまってほしそう",
    clean: "体がよごれてきた",
    energy: "つかれてねむそう",
  };
  const action: Record<StatKey, ActionId> = { hunger: "feed", happy: "play", clean: "bath", energy: "sleep" };
  // げんきが少ないときに「あそぶ」はすすめない
  const act = k === "happy" && pet.stats.energy < 20 ? "pet" : action[k];
  return { stat: k, action: act, text: text[k] };
}
