/**
 * おでかけ先。大きくなるほど行ける場所が増える（あかちゃんはワクチンが済むまでおうちで）。
 */
import type { Stage } from "./types";

export type PlaceId = "park" | "dogrun" | "beach";

export type Place = {
  id: PlaceId;
  label: string;
  /** 行けるようになる段階 */
  minStage: Stage;
  /** 一覧で見せるひとこと */
  text: string;
  /** 着いたときのセリフ */
  arrive: string;
  /** 帰ってきたときの日記 */
  diary: string;
  /** 一覧のカードの色（空・地面） */
  colors: [string, string];
};

export const PLACES: Place[] = [
  {
    id: "park",
    label: "近所の公園",
    minStage: 1,
    text: "芝生と小道とベンチ。はじめてのおでかけに",
    arrive: "こうえん！においがいっぱい！",
    diary: "近所の公園へおでかけ。芝生のにおいをたくさんかいだ",
    colors: ["#BFE3FF", "#8CBF5F"],
  },
  {
    id: "dogrun",
    label: "ドッグラン",
    minStage: 2,
    text: "柵の中なら思いきり走れる。やんちゃ期から",
    arrive: "はしっていいの！？",
    diary: "ドッグランで思いきり走りまわった",
    colors: ["#C6E6FF", "#9CCB6A"],
  },
  {
    id: "beach",
    label: "海辺",
    minStage: 3,
    text: "波の音と砂浜。おとなになったら遠出しよう",
    arrive: "うみだー！",
    diary: "海辺へ遠出。波打ちぎわで足をぬらした",
    colors: ["#9FD6FF", "#EBD3A6"],
  },
];

export const placeById = (id: string | null | undefined) => PLACES.find((p) => p.id === id);

/** いま行けるか（行けなければ、その理由） */
export function canGo(stage: Stage, place: Place): { ok: true } | { ok: false; why: string } {
  if (stage >= place.minStage) return { ok: true };
  const NAME = ["あかちゃん", "子犬", "やんちゃ期", "おとな"];
  return { ok: false, why: stage === 0 && place.minStage === 1 ? "ワクチンが済む「子犬」になったら行けます" : `「${NAME[place.minStage]}」になったら行けます` };
}
