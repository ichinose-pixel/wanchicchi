import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { act, ageDays, createPet, migrate, nextStage, skipTime, skipToNextStage, tick } from "../src/lib/game";
import { PRESETS } from "../src/lib/defaults";
import { decidePersonality } from "../src/lib/personality";
import { EVAL_STEPS, nextEvalStep } from "../src/lib/evaluation";
import { capToStage, growth, STAGE_DAYS } from "../src/three/growth";
import { modelFor } from "../src/three/modelPick";
import { command, createBrain, step, type BrainState } from "../src/three/brain";
import type { Pet } from "../src/lib/types";

const NOON = new Date(2026, 11, 17, 12, 0, 0).getTime();
const newPet = (): Pet => ({ ...createPet("ちっち", PRESETS[0].traits, null, "shiba", NOON), timeOffset: NOON - Date.now() });

describe("成長（評価モードの時間スキップ）", () => {
  it("次の段階へ：段階が上がり、見出しの段階と年齢がそろう", () => {
    let p = newPet();
    for (const want of [1, 2, 3]) {
      p = skipToNextStage(p);
      assert.equal(p.stage, want);
      assert.ok(ageDays(p) >= STAGE_DAYS[want] && ageDays(p) < STAGE_DAYS[want] + 0.1);
    }
    assert.equal(nextStage(p), null);
    assert.equal(skipToNextStage(p), p);
  });

  it("何日ぶんまとめて進めても壊れない（段階・性格・背くらべ・できたこと）", () => {
    const p = skipTime(newPet(), 24 * 40);
    assert.equal(p.stage, 3);
    assert.ok(p.personality);
    assert.equal(p.heights.length, 6); // 1・8・15・22・29・36日目
    assert.ok(p.heights.every((h, i) => i === 0 || h.cm >= p.heights[i - 1].cm));
    assert.ok(p.milestones.includes("stage3"));
    // 段階のお祝いは成長の瞬間で見せるので、ふつうのお祝いには入れない
    assert.ok(!p.celebrate.some((id) => id.startsWith("stage")));
    assert.equal(p.grownSeen, 0); // まだ成長の瞬間を見ていない
    assert.ok(p.stats.hunger >= 0);
  });

  it("時間がほとんど進んでいなくても、段階は日齢に合わせて更新される", () => {
    const p = { ...newPet(), bornAt: NOON - 8 * 86_400_000 };
    assert.equal(tick(p).stage, 2);
  });

  it("前の版のデータは、見た段階の演出をくり返さない", () => {
    const old = { ...newPet(), stage: 2 } as Partial<Pet>;
    delete old.grownSeen;
    delete old.heights;
    delete old.personality;
    const p = migrate(JSON.parse(JSON.stringify(old)))!;
    assert.equal(p.grownSeen, 2);
    assert.deepEqual(p.heights, []);
  });
});

describe("性格", () => {
  const with_ = (c: Partial<Pet["counts"]>, tricks: Pet["tricks"] = {}): Pet => ({ ...newPet(), counts: { ...newPet().counts, ...c }, tricks });
  it("育て方で決まる", () => {
    assert.equal(decidePersonality(with_({ pet: 80 })), "amaenbo");
    assert.equal(decidePersonality(with_({ play: 20, pet: 20 })), "yancha");
    assert.equal(decidePersonality(with_({ walk: 15 })), "ottori");
    assert.equal(decidePersonality(with_({}, { sit: 30, paw: 20 })), "orikou");
    assert.equal(decidePersonality(with_({})), "ottori");
  });
});

describe("成長のかたち", () => {
  it("段階の中では少しずつ、段階が変わるとぐっと大きくなる", () => {
    for (let i = 1; i < STAGE_DAYS.length; i++) {
      const before = growth(STAGE_DAYS[i] - 0.01).size;
      const after = growth(STAGE_DAYS[i]).size;
      assert.ok(after - before > 0.08, `段階${i}`);
    }
    assert.equal(capToStage(8, 1), STAGE_DAYS[2] - 0.01);
    assert.equal(capToStage(30, 3), 30);
  });
});

describe("評価の案内", () => {
  it("順番に進む", () => {
    let p = newPet();
    assert.equal(nextEvalStep(p), 1);
    p = act(p, "feed").pet;
    p = act(p, "pet").pet;
    p = act(p, "bath").pet;
    assert.equal(nextEvalStep(p), 2);
    assert.equal(EVAL_STEPS.length, 8);
  });
});

describe("段階ごとのモデル", () => {
  const sets = { shiba: { baby: { src: 1, length: 0.42, adult: 0 }, adult: { src: 3, length: 0.7, adult: 1 } } };
  it("その段階のモデルがなければ近い段階のもの", () => {
    assert.equal(modelFor("shiba", 0, sets)?.src, 1);
    assert.equal(modelFor("shiba", 2, sets)?.src, 1);
    assert.equal(modelFor("shiba", 3, sets)?.src, 3);
    assert.equal(modelFor("shiba", 3, { shiba: { baby: sets.shiba.baby } })?.key, "baby");
    assert.equal(modelFor("nope", 1, sets), null);
  });
});

describe("段階ごとのふるまい", () => {
  // 結果が毎回同じになるように、決まった並びの乱数を使う
  const seeded = (seed: number) => () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
  const run = (b: BrainState, secs: number, rand = seeded(7)) => {
    const clips = new Map<string, number>();
    const events: string[] = [];
    for (let t = 0; t < secs; t += 0.1) {
      const r = step(b, 0.1, rand);
      b = r.b;
      clips.set(b.clip, (clips.get(b.clip) ?? 0) + 0.1);
      events.push(...r.events);
    }
    return { b, clips, events };
  };
  it("あかちゃんはよく寝て、やんちゃ期はよく走る", () => {
    const baby = run(createBrain("normal", 0.9, { stage: 0 }), 600);
    const yancha = run(createBrain("normal", 1.4, { stage: 2 }), 600);
    assert.ok((baby.clips.get("sleep") ?? 0) > (yancha.clips.get("sleep") ?? 0));
    assert.ok((yancha.clips.get("run") ?? 0) > (baby.clips.get("run") ?? 0));
    assert.ok(yancha.events.includes("pickSlipper"));
  });
  it("やんちゃ期は呼んでもたまに来ない", () => {
    const b = command(createBrain("normal", 1.4, { stage: 2 }), { type: "call", at: { x: 0, z: 0.7 } }, () => 0.1);
    assert.equal(b.queue[0].kind, "event");
    const adult = command(createBrain("normal", 1.6, { stage: 3 }), { type: "call", at: { x: 0, z: 0.7 } }, () => 0.1);
    assert.equal(adult.queue[0].kind, "go");
  });
  it("おとなは覚えた芸を自分から見せる", () => {
    const r = run(createBrain("happy", 1.6, { stage: 3, personality: "orikou", known: ["paw", "sit"] }), 900);
    assert.ok(r.events.includes("showOff"));
  });
});
