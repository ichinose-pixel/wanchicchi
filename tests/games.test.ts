import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createPet } from "../src/lib/game";
import { PRESETS } from "../src/lib/defaults";
import { claim, enter, like, LIKES_PER_DAY, ranking, result, weekOf, weekStart } from "../src/lib/contest";
import { DOG_Y, finishGame, GAME_BONES_DAY, GAME_SECONDS, moveDog, newGame, stepGame, type CatchGame } from "../src/lib/minigame";
import type { Pet } from "../src/lib/types";

const NOON = new Date(2026, 11, 17, 12, 0, 0).getTime();
const newPet = (at = NOON): Pet => ({ ...createPet("ちっち", PRESETS[0].traits, null, "shiba", at), timeOffset: at - Date.now() });
const seeded = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

describe("おやつキャッチ", () => {
  it("犬の上に落ちたおやつは点になり、まずいものは減点して目がまわる", () => {
    let g: CatchGame = { ...newGame(), nextDrop: 99, drops: [{ id: 1, kind: "jerky", x: 0.5, y: DOG_Y - 0.01, vy: 0.4, spin: 0 }] };
    g = stepGame(g, 0.1);
    assert.equal(g.score, 3);
    g = { ...g, drops: [{ id: 2, kind: "choco", x: 0.5, y: DOG_Y - 0.01, vy: 0.4, spin: 0 }] };
    g = stepGame(g, 0.1);
    assert.equal(g.score, 0);
    assert.ok(g.dizzy > 0);
    // 目がまわっている間は動けない
    assert.equal(moveDog(g, 0.1).dogX, 0.5);
  });

  it("よそに落ちたおやつは取れない。30秒で終わる", () => {
    let g: CatchGame = { ...newGame(), nextDrop: 99, drops: [{ id: 1, kind: "bone", x: 0.9, y: DOG_Y - 0.01, vy: 0.4, spin: 0 }] };
    g = stepGame(g, 0.1);
    assert.equal(g.score, 0);
    const rand = seeded(5);
    while (!g.over) g = stepGame(g, 0.05, rand);
    assert.equal(g.t, GAME_SECONDS);
  });

  it("ずっと犬を動かせば点が入る。ほねは1日の上限まで", () => {
    const rand = seeded(9);
    let g = newGame();
    while (!g.over) {
      const target = g.drops.filter((d) => d.kind === "bone" || d.kind === "jerky" || d.kind === "gold").sort((a, b) => b.y - a.y)[0];
      if (target) g = moveDog(g, target.x);
      g = stepGame(g, 1 / 30, rand);
    }
    assert.ok(g.score > 20, String(g.score));
    let p = newPet();
    let total = 0;
    for (let i = 0; i < 6; i++) {
      const r = finishGame(p, 200);
      total += r.got;
      p = r.pet;
    }
    assert.equal(total, GAME_BONES_DAY);
    assert.equal(p.games.catchBest, 200);
  });
});

describe("フォトコンテスト", () => {
  it("週の区切りは月曜0時", () => {
    const w = weekOf(NOON);
    const mon = new Date(weekStart(w));
    assert.equal(mon.getDay(), 1);
    assert.equal(mon.getHours(), 0);
    assert.equal(weekOf(weekStart(w + 1)), w + 1);
    assert.equal(weekOf(weekStart(w + 1) - 1), w);
  });

  it("参加するとほねがもらえ、ランキングに入る。差しかえではもらえない", () => {
    const p0 = newPet();
    const a = enter(p0, { id: "p1", uri: "data:x" });
    assert.equal(a.got, 20);
    const list = ranking(a.pet, weekOf(NOON), NOON);
    assert.equal(list.filter((e) => e.mine).length, 1);
    assert.equal(list.length, 12);
    const b = enter(a.pet, { id: "p2", uri: "data:y" });
    assert.equal(b.got, 0);
    assert.equal(b.pet.contest?.photoId, "p2");
  });

  it("週が終わると結果が出て、順位のほねを1回だけ受けとれる", () => {
    const p = enter(newPet(), { id: "p1", uri: "data:x" }).pet;
    assert.equal(result(p), null);
    const later: Pet = { ...p, timeOffset: p.timeOffset + 8 * 86400000 };
    const r = result(later)!;
    assert.ok(r.rank >= 1 && r.rank <= 12);
    const c = claim(later);
    assert.equal(c.got, r.prize);
    assert.equal(result(c.pet), null);
    assert.equal(claim(c.pet).got, 0);
  });

  it("いいねは1日5回まで、同じ子には1回", () => {
    let p = newPet();
    const ids = ranking(p, weekOf(NOON), NOON).map((e) => e.id);
    assert.equal(like(p, ids[0]).ok, true);
    p = like(p, ids[0]).pet;
    assert.equal(like(p, ids[0]).ok, false);
    for (let i = 1; i < 10; i++) p = like(p, ids[i]).pet;
    assert.equal(p.contestLikes.ids.length, LIKES_PER_DAY);
  });
});
