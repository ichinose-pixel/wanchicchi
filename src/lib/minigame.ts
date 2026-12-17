/**
 * ミニゲーム「おやつキャッチ」：上から落ちてくるおやつを、犬を左右に動かして受けとめる。
 * 犬が食べてはいけないもの（チョコ・たまねぎ・ぶどう）はよける。30秒で終わり。
 * 画面に依らないよう、横は 0〜1、縦は 0（上）〜1（下）で計算する。
 */
import { dayKey, earn, nowFor } from "./game";
import type { Pet } from "./types";

export type DropKind = "bone" | "jerky" | "gold" | "choco" | "onion" | "grape";
export type Drop = { id: number; kind: DropKind; x: number; y: number; vy: number; spin: number };
export type Pop = { id: number; x: number; y: number; text: string; good: boolean; t: number };
export type CatchGame = {
  t: number;
  score: number;
  combo: number;
  best: number;
  /** 犬の位置（0〜1）と、まずいものを受けたあとの目まい（秒） */
  dogX: number;
  dizzy: number;
  drops: Drop[];
  pops: Pop[];
  nextDrop: number;
  seq: number;
  caught: number;
  missed: number;
  over: boolean;
};

export const GAME_SECONDS = 30;
/** 1回でもらえるほねの上限と、1日の上限 */
export const GAME_BONES_MAX = 60;
export const GAME_BONES_DAY = 150;

export const DROPS: Record<DropKind, { label: string; points: number; good: boolean; weight: number }> = {
  bone: { label: "ほね", points: 1, good: true, weight: 48 },
  jerky: { label: "ジャーキー", points: 3, good: true, weight: 22 },
  gold: { label: "金のほね", points: 10, good: true, weight: 4 },
  choco: { label: "チョコ", points: -5, good: false, weight: 10 },
  onion: { label: "たまねぎ", points: -5, good: false, weight: 9 },
  grape: { label: "ぶどう", points: -5, good: false, weight: 7 },
};

/** 犬の口の高さと、受けとめられる幅 */
export const DOG_Y = 0.84;
export const CATCH_W = 0.13;

export function newGame(best = 0): CatchGame {
  return { t: 0, score: 0, combo: 0, best, dogX: 0.5, dizzy: 0, drops: [], pops: [], nextDrop: 0.4, seq: 0, caught: 0, missed: 0, over: false };
}

function pickKind(rand: () => number, t: number): DropKind {
  // 後半ほど、よけるものが少し増える
  const w = Object.entries(DROPS).map(([k, d]) => [k, d.good ? d.weight : d.weight * (1 + t / GAME_SECONDS)] as const);
  let r = rand() * w.reduce((a, [, x]) => a + x, 0);
  for (const [k, x] of w) {
    if ((r -= x) < 0) return k as DropKind;
  }
  return "bone";
}

/** 犬を動かす（目まい中は動けない） */
export function moveDog(g: CatchGame, x: number): CatchGame {
  if (g.over || g.dizzy > 0) return g;
  return { ...g, dogX: Math.max(0.06, Math.min(0.94, x)) };
}

/** 時間を進める */
export function stepGame(g: CatchGame, dt: number, rand: () => number = Math.random): CatchGame {
  if (g.over) return g;
  const t = Math.min(GAME_SECONDS, g.t + dt);
  const speedUp = 1 + (t / GAME_SECONDS) * 0.9;
  let { score, combo, seq, caught, missed, nextDrop } = g;
  const pops = g.pops.map((p) => ({ ...p, t: p.t + dt })).filter((p) => p.t < 0.9);
  const drops: Drop[] = [];
  for (const d of g.drops) {
    const y = d.y + d.vy * speedUp * dt;
    const prevY = d.y;
    // 口の高さを通りすぎた瞬間に、犬のそばなら受けとめる
    if (prevY < DOG_Y && y >= DOG_Y && Math.abs(d.x - g.dogX) < CATCH_W) {
      const info = DROPS[d.kind];
      if (info.good) {
        combo += 1;
        const bonus = combo >= 5 ? 1 : 0;
        score += info.points + bonus;
        caught += 1;
        pops.push({ id: d.id, x: d.x, y: DOG_Y - 0.08, text: `+${info.points + bonus}`, good: true, t: 0 });
      } else {
        combo = 0;
        score = Math.max(0, score + info.points);
        pops.push({ id: d.id, x: d.x, y: DOG_Y - 0.08, text: `${info.label}はダメ！`, good: false, t: 0 });
        g = { ...g, dizzy: 0.9 };
      }
      continue;
    }
    if (y > 1.08) {
      if (DROPS[d.kind].good) {
        combo = 0;
        missed += 1;
      }
      continue;
    }
    drops.push({ ...d, y, spin: d.spin + dt * 2 });
  }
  nextDrop -= dt;
  if (nextDrop <= 0 && t < GAME_SECONDS - 0.8) {
    const kind = pickKind(rand, t);
    drops.push({ id: ++seq, kind, x: 0.08 + rand() * 0.84, y: -0.06, vy: 0.32 + rand() * 0.18 + (kind === "gold" ? 0.15 : 0), spin: rand() * 6 });
    nextDrop = Math.max(0.32, 0.75 - t * 0.012) * (0.7 + rand() * 0.6);
  }
  const over = t >= GAME_SECONDS;
  return { ...g, t, score, combo, seq, caught, missed, nextDrop, drops, pops, dizzy: Math.max(0, g.dizzy - dt), over, best: over ? Math.max(g.best, score) : g.best };
}

/** 終わったら、ほねに替える（1日の上限つき）。いちばんの点も記録する */
export function finishGame(pet: Pet, score: number): { pet: Pet; got: number; best: boolean } {
  const now = nowFor(pet);
  const today = dayKey(now);
  const games = pet.games.day === today ? pet.games : { ...pet.games, day: today, earned: 0 };
  const got = Math.max(0, Math.min(Math.ceil(score / 2), GAME_BONES_MAX, GAME_BONES_DAY - games.earned));
  const best = score > games.catchBest;
  const next: Pet = { ...pet, games: { ...games, earned: games.earned + got, plays: games.plays + 1, catchBest: Math.max(games.catchBest, score) } };
  return { pet: got ? earn(next, got, "other", now).pet : next, got, best };
}
