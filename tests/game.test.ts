import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { act, checkMilestones, createPet, dayKey, migrate, moodOf, rename, setGrowthPaused, skipTime, tick, treatsLeft, visit } from "../src/lib/game";
import { dayNumber } from "../src/lib/milestones";
import { planReminders, toDaytime } from "../src/lib/reminders";
import { PRESETS } from "../src/lib/defaults";
import type { Pet } from "../src/lib/types";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
// 2026-12-17 12:00 JST（テストは TZ=Asia/Tokyo で動かす）
const NOON = new Date(2026, 11, 17, 12, 0, 0).getTime();

const newPet = (at = NOON) => createPet("ちっち", PRESETS[0].traits, null, "shiba", at);
/** 時計をずらして、その時刻の状態にする */
const at = (p: Pet, t: number): Pet => ({ ...p, timeOffset: t - Date.now() });

describe("時間経過", () => {
  it("放っておくと減るが、0で止まって死なない", () => {
    const p = tick(at(newPet(), NOON + 10 * DAY), NOON + 10 * DAY);
    assert.equal(p.stats.hunger, 0);
    assert.ok(p.stats.happy >= 0);
    assert.equal(p.name, "ちっち");
  });

  it("減るのは最大48時間ぶんまで", () => {
    const a = tick(newPet(), NOON + 48 * HOUR);
    const b = tick(newPet(), NOON + 480 * HOUR); // 同じ時刻で比べる
    assert.deepEqual(a.stats, b.stats);
  });

  it("端末の時計が戻されても壊れない", () => {
    const p = tick(newPet(), NOON - 5 * HOUR);
    assert.equal(p.lastTick, NOON - 5 * HOUR);
    assert.deepEqual(p.stats, newPet().stats);
  });

  it("日数に応じて成長し、日記に書かれる", () => {
    const p = tick(newPet(), NOON + 8 * DAY);
    assert.equal(p.stage, 2);
    assert.ok(p.diary.some((d) => d.text.includes("やんちゃ期")));
  });

  it("成長をとめると年齢が進まず、再開すると続きから", () => {
    let p = at(newPet(), NOON + 1 * DAY);
    p = setGrowthPaused(p, true);
    p = at(p, NOON + 30 * DAY);
    p = tick(p, NOON + 30 * DAY);
    assert.equal(p.stage, 0);
    p = setGrowthPaused(p, false);
    p = tick(p, NOON + 30 * DAY + HOUR);
    assert.equal(p.stage, 0);
    // うちに来てからの日数は、成長を止めても進む
    assert.equal(dayNumber(p, NOON + 30 * DAY), 31);
  });
});

describe("お世話", () => {
  it("ごはんでおなかが増える。満腹なら断られる", () => {
    let p = at({ ...newPet(), stats: { hunger: 40, happy: 50, clean: 50, energy: 50 } }, NOON);
    const r = act(p, "feed");
    assert.ok(r.ok);
    assert.ok(r.pet.stats.hunger > 70);
    p = at({ ...newPet(), stats: { hunger: 95, happy: 50, clean: 50, energy: 50 } }, NOON);
    assert.equal(act(p, "feed").ok, false);
  });

  it("おやつは1日3回まで。次の日にはまたもらえる", () => {
    let p = at({ ...newPet(), stats: { hunger: 10, happy: 10, clean: 50, energy: 50 } }, NOON);
    for (let i = 0; i < 3; i++) {
      const r = act(p, "treat");
      assert.ok(r.ok, `treat ${i}`);
      p = r.pet;
    }
    assert.equal(treatsLeft(p), 0);
    assert.equal(act(p, "treat").ok, false);
    p = at(p, NOON + DAY);
    assert.equal(treatsLeft(p), 3);
    assert.ok(act(p, "treat").ok);
  });

  it("眠っているときはなでると起きる。ほかのお世話はできない", () => {
    const p = at({ ...newPet(), sleeping: true, stats: { hunger: 50, happy: 50, clean: 50, energy: 30 } }, NOON);
    assert.equal(act(p, "feed").ok, false);
    const r = act(p, "pet");
    assert.equal(r.pet.sleeping, false);
  });

  it("夜はねむそう、空腹ならさみしそう", () => {
    const night = new Date(2026, 11, 17, 23, 0).getTime();
    assert.equal(moodOf(newPet(), night), "sleepy");
    assert.equal(moodOf({ ...newPet(), stats: { hunger: 10, happy: 80, clean: 80, energy: 80 } }, NOON), "sad");
  });
});

describe("できたこと", () => {
  it("はじめてのおさんぽで達成し、お祝い待ちに入る", () => {
    const p = at({ ...newPet(), stats: { hunger: 80, happy: 50, clean: 80, energy: 80 } }, NOON);
    const r = act(p, "walk");
    assert.ok(r.pet.milestones.includes("walk1"));
    assert.ok(r.pet.celebrate.includes("walk1"));
  });

  it("同じものは二度達成しない", () => {
    let p = { ...newPet(), counts: { ...newPet().counts, walk: 1 } };
    p = checkMilestones(p, NOON);
    const n = p.diary.length;
    p = checkMilestones(p, NOON + HOUR);
    assert.equal(p.diary.length, n);
  });

  it("1週間記念は8日目ではなく7日目に", () => {
    const p6 = checkMilestones(newPet(), NOON + 5 * DAY);
    assert.ok(!p6.milestones.includes("day7"));
    const p7 = checkMilestones(newPet(), NOON + 6 * DAY);
    assert.ok(p7.milestones.includes("day7"));
  });
});

describe("会いに来た日", () => {
  it("毎日来ると連続日数が増え、1日あくとリセット", () => {
    let p = newPet();
    for (let d = 1; d <= 6; d++) p = visit(p, NOON + d * DAY);
    assert.equal(p.visits.streak, 7);
    assert.ok(p.milestones.includes("streak7"));
    p = visit(p, NOON + 8 * DAY);
    assert.equal(p.visits.streak, 1);
    assert.equal(p.visits.best, 7);
    assert.equal(p.visits.total, 8);
  });

  it("同じ日に何度開いても1回", () => {
    const p = visit(visit(newPet(), NOON + DAY), NOON + DAY + HOUR);
    assert.equal(p.visits.total, 2);
  });
});

describe("保存データ", () => {
  it("古い形式のデータも読める", () => {
    const old = { ...newPet() } as Partial<Pet>;
    delete old.adoptedAt;
    delete old.treats;
    delete old.milestones;
    delete old.celebrate;
    delete old.visits;
    delete old.tricks;
    delete old.souvenirs;
    delete old.outfit;
    const counts = { ...old.counts! } as Partial<Pet["counts"]>;
    delete counts.treat;
    old.counts = counts as Pet["counts"];
    const p = migrate(JSON.parse(JSON.stringify(old)));
    assert.ok(p);
    assert.equal(p.counts.treat, 0);
    assert.equal(p.adoptedAt, NOON);
    assert.deepEqual(p.milestones, []);
    assert.deepEqual(p.tricks, {});
    assert.deepEqual(p.souvenirs, {});
    assert.equal(p.outfit.collar, "collar-red");
  });

  it("壊れたデータは読まない", () => {
    assert.equal(migrate(null), null);
    assert.equal(migrate({ version: 2 }), null);
    assert.equal(migrate("x"), null);
  });

  it("名前を変えると日記に残る", () => {
    const p = rename(newPet(), "  ぽち ");
    assert.equal(p.name, "ぽち");
    assert.ok(p.diary[0].text.includes("ぽち"));
    assert.equal(rename(p, " "), p);
  });

  it("開発用の時間スキップ", () => {
    const p = skipTime(newPet(Date.now()), 72);
    assert.ok(p.timeOffset >= 72 * HOUR);
  });
});

describe("お知らせ", () => {
  it("夜には鳴らさず朝8時にずらす", () => {
    const t = toDaytime(new Date(2026, 11, 17, 23, 30).getTime());
    assert.equal(new Date(t).getHours(), 8);
    assert.equal(new Date(t).getDate(), 18);
    const early = toDaytime(new Date(2026, 11, 18, 5, 0).getTime());
    assert.equal(new Date(early).getDate(), 18);
    assert.equal(new Date(early).getHours(), 8);
  });

  it("多くても4件、すべて未来・昼間、近すぎるものはまとめる", () => {
    const list = planReminders(newPet(), NOON);
    assert.ok(list.length >= 2 && list.length <= 4);
    for (const r of list) {
      assert.ok(r.at > NOON);
      const h = new Date(r.at).getHours();
      assert.ok(h >= 8 && h < 21, `${r.id} at ${h}`);
    }
    for (let i = 1; i < list.length; i++) assert.ok(list[i].at - list[i - 1].at >= 2 * HOUR);
  });

  it("1週間記念の朝にお知らせ", () => {
    const list = planReminders(newPet(), NOON + 2 * DAY);
    const a = list.find((r) => r.id === "anniv-7");
    assert.ok(a);
    assert.equal(dayKey(a.at), dayKey(NOON + 6 * DAY));
  });
});

describe("昼と夜", () => {
  it("夜のあいだはおなかの減りがゆるやかで、げんきが回復する", () => {
    const base = { ...newPet(), stats: { hunger: 80, happy: 80, clean: 80, energy: 40 } };
    const day = tick({ ...base, lastTick: NOON }, NOON + 6 * HOUR); // 12時→18時
    const night = tick({ ...base, lastTick: NOON + 12 * HOUR }, NOON + 18 * HOUR); // 0時→6時
    assert.ok(night.stats.hunger > day.stats.hunger);
    assert.ok(night.stats.energy > day.stats.energy);
  });
});

describe("犬種", () => {
  it("選べるのは3Dで暮らせる3種。前の版の写真の子や、犬種のない子は柴犬として読みこむ", () => {
    assert.equal(createPet("x", PRESETS[0].traits, null, "dachshund").dogId, "dachshund");
    assert.equal(createPet("x", PRESETS[0].traits, null, null).dogId, "shiba");
    const old = { ...newPet(), dogId: "golden", seen: ["baby/base"] } as unknown;
    assert.equal(migrate(old)!.dogId, "shiba");
    const poodle = { ...newPet(), dogId: "poodle" } as unknown;
    assert.equal(migrate(poodle)!.dogId, "poodle");
  });
});
