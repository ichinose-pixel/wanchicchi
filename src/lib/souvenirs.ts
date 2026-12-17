/**
 * おさんぽのおみやげ。季節と時間帯で見つかるものが変わる。集めると図鑑（アルバム）に並ぶ。
 */
import type { PlaceId } from "./places";

/** places があるものは、そのおでかけ先でしか見つからない */
export type Souvenir = { id: string; label: string; text: string; months?: number[]; hours?: [number, number]; rare?: boolean; places?: PlaceId[] };

export const SOUVENIRS: Souvenir[] = [
  { id: "leaf", label: "きれいな葉っぱ", text: "つやつやの葉っぱをくわえて帰ってきた" },
  { id: "stick", label: "ちょうどいい木の枝", text: "自分より長い枝をひきずって帰ってきた" },
  { id: "pebble", label: "まるい小石", text: "まんまるの小石を大事そうに持ってきた" },
  { id: "feather", label: "鳥の羽", text: "ふわふわの羽を見つけた" },
  { id: "clover", label: "四つ葉のクローバー", text: "なんと四つ葉のクローバー！", rare: true },
  { id: "sakura", label: "桜の花びら", text: "鼻の頭に桜の花びらをのせて帰ってきた", months: [3, 4] },
  { id: "tanpopo", label: "たんぽぽの綿毛", text: "たんぽぽの綿毛を飛ばしてはしゃいでいた", months: [4, 5] },
  { id: "ajisai", label: "あじさいの葉", text: "雨上がりのあじさいの葉っぱ", months: [6, 7] },
  { id: "semi", label: "せみのぬけがら", text: "せみのぬけがらをそっと置いた", months: [7, 8] },
  { id: "acorn", label: "どんぐり", text: "どんぐりをころころ転がしていた", months: [9, 10, 11] },
  { id: "momiji", label: "もみじ", text: "まっかなもみじを背中にくっつけて帰ってきた", months: [10, 11] },
  { id: "matsubokkuri", label: "まつぼっくり", text: "まつぼっくりをかじって遊んでいた", months: [11, 12, 1] },
  { id: "snow", label: "雪だま", text: "小さな雪だまをくわえて、すぐとけちゃった", months: [12, 1, 2] },
  { id: "tsukushi", label: "つくし", text: "つくしのにおいをかいでくしゃみした", months: [3, 4] },
  { id: "sunrise", label: "朝つゆの草", text: "朝つゆで足がびしょびしょ", hours: [5, 9] },
  { id: "firefly", label: "ほたるの光", text: "ほたるを目で追いかけていた", months: [6, 7], hours: [19, 23], rare: true },
  { id: "moon", label: "おつきみ", text: "まんまるのお月さまを見上げていた", hours: [18, 24] },
  { id: "lostball", label: "忘れもののボール", text: "だれかの忘れたボールを見つけて、得意げ", places: ["park"] },
  { id: "tennis", label: "テニスボール", text: "ドッグランでもらったテニスボールをはなさない", places: ["dogrun"] },
  { id: "friend", label: "ともだちのにおい", text: "ドッグランで会った子と、おしりのにおいをかぎあった", places: ["dogrun"] },
  { id: "shell", label: "貝がら", text: "波打ちぎわで白い貝がらを見つけた", places: ["beach"] },
  { id: "driftwood", label: "流木", text: "自分よりずっと長い流木を引きずってきた", places: ["beach"] },
  { id: "sakuragai", label: "さくら貝", text: "うすいピンクのさくら貝。宝物にしよう", places: ["beach"], rare: true },
];

/** いまの季節・時間・場所で見つかるもの（place なしはいつものおさんぽ） */
export function available(now: number, place?: PlaceId) {
  const d = new Date(now);
  const m = d.getMonth() + 1;
  const h = d.getHours();
  return SOUVENIRS.filter(
    (s) => (!s.months || s.months.includes(m)) && (!s.hours || (h >= s.hours[0] && h < s.hours[1])) && (!s.places || (place !== undefined && s.places.includes(place))),
  );
}

/** おさんぽで見つけるおみやげを選ぶ（まだ持っていないものと季節ものが出やすい） */
export function findSouvenir(now: number, have: Record<string, number>, rand: () => number = Math.random, place?: PlaceId): Souvenir {
  const list = available(now, place);
  // おでかけ先ならではのものが出やすい
  const weight = (s: Souvenir) => (s.rare ? 0.25 : 1) * (have[s.id] ? 1 : 2.5) * (s.months || s.hours ? 1.8 : 1) * (s.places ? 3 : 1);
  const total = list.reduce((a, s) => a + weight(s), 0);
  let r = rand() * total;
  for (const s of list) {
    r -= weight(s);
    if (r <= 0) return s;
  }
  return list[list.length - 1];
}
