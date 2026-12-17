/**
 * しつけ・芸。練習するほど成功しやすくなる（最初は3回に1回くらい）。
 * 失敗してもかわいく：首をかしげたり、知っている別の芸をしたりする。
 */
import { checkMilestones, log, nowFor } from "./game";
import type { Pet } from "./types";

export type TrickId = "sit" | "down" | "paw" | "wait" | "spin";

export const TRICKS: { id: TrickId; label: string; call: string; minDays: number }[] = [
  { id: "sit", label: "おすわり", call: "おすわり！", minDays: 0 },
  { id: "paw", label: "お手", call: "お手！", minDays: 0 },
  { id: "down", label: "ふせ", call: "ふせ！", minDays: 1 },
  { id: "wait", label: "まて", call: "まて…", minDays: 3 },
  { id: "spin", label: "くるっ", call: "くるっ！", minDays: 7 },
];

/** 練習回数から、成功する確率（0〜1） */
export function successRate(practice: number) {
  return Math.min(0.97, 0.3 + practice * 0.07);
}

/** 覚えた（成功率 9割以上） */
export const mastered = (practice: number) => successRate(practice) >= 0.9;

export type TrickResult = { pet: Pet; ok: boolean; say: string; did: TrickId | "tilt" };

export function practice(pet: Pet, id: TrickId, rand: () => number = Math.random): TrickResult {
  const now = nowFor(pet);
  const n = pet.tricks[id] ?? 0;
  const trick = TRICKS.find((t) => t.id === id)!;
  if (pet.sleeping) return { pet, ok: false, say: `${pet.name}はすやすや眠っている…`, did: "tilt" };
  const ok = rand() < successRate(n);
  const tricks = { ...pet.tricks, [id]: n + 1 };
  const stats = { ...pet.stats, happy: Math.min(100, pet.stats.happy + (ok ? 3 : 1)) };
  let next: Pet = { ...pet, tricks, stats, bond: pet.bond + (ok ? 1 : 0) };
  if (ok && !mastered(n) && mastered(n + 1)) next = log(next, now, `「${trick.label}」をおぼえた！えらいね。`);
  next = checkMilestones(next, now);
  if (ok) return { pet: next, ok, say: pickOk(), did: id };
  // 失敗：知っている別の芸をするか、首をかしげる
  const known = (Object.keys(pet.tricks) as TrickId[]).filter((k) => k !== id && (pet.tricks[k] ?? 0) > 2);
  const other = known.length && rand() < 0.5 ? known[Math.floor(rand() * known.length)] : null;
  return { pet: next, ok, say: other ? "…あれ？ちがった？" : "？（くびをかしげている）", did: other ?? "tilt" };
}

const pickOk = () => ["できた！", "ほめて！ほめて！", "かんたんだよ〜", "どう？"][Math.floor(Math.random() * 4)];
