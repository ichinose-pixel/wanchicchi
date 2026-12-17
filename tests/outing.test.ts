import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createPet, skipToNextStage } from "../src/lib/game";
import { PRESETS } from "../src/lib/defaults";
import { comeHome, FINDS_PER_OUTING, goOut, sniff } from "../src/lib/outing";
import { SOUVENIRS } from "../src/lib/souvenirs";
import { createBrain, step } from "../src/three/brain";
import type { Pet } from "../src/lib/types";

const NOON = new Date(2026, 11, 17, 12, 0, 0).getTime();
const newPet = (): Pet => ({ ...createPet("ちっち", PRESETS[0].traits, null, "shiba", NOON), timeOffset: NOON - Date.now() });
const seeded = (seed: number) => () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);

describe("おでかけ", () => {
  it("あかちゃんはまだ出かけられない。段階が上がると行き先が増える", () => {
    const baby = newPet();
    assert.equal(goOut(baby, "park").ok, false);
    const child = skipToNextStage(baby);
    assert.equal(goOut(child, "park").ok, true);
    assert.equal(goOut(child, "dogrun").ok, false);
    const adult = skipToNextStage(skipToNextStage(child));
    assert.equal(goOut(adult, "beach").ok, true);
  });

  it("においをかぐと、1回のおでかけでおみやげを3つまで見つける", () => {
    const child = skipToNextStage(newPet());
    let p = { ...goOut(child, "park").pet, stats: { ...child.stats, energy: 100 } };
    const rand = seeded(3);
    let found = 0;
    for (let i = 0; i < 6; i++) {
      const r = sniff(p, rand);
      if (r.ok) found++;
      p = r.pet;
    }
    assert.equal(found, FINDS_PER_OUTING);
    assert.equal(Object.values(p.souvenirs).reduce((a, b) => a + b, 0), FINDS_PER_OUTING);
  });

  it("ここだけのおみやげは、その場所でしか見つからない", () => {
    const adult = skipToNextStage(skipToNextStage(skipToNextStage(newPet())));
    const beachOnly = new Set(SOUVENIRS.filter((s) => s.places?.includes("beach")).map((s) => s.id));
    const rand = seeded(9);
    let atBeach = 0;
    for (let i = 0; i < 30; i++) {
      const r = sniff(goOut(adult, "beach").pet, rand);
      if (r.souvenir && beachOnly.has(r.souvenir.id)) atBeach++;
      const park = sniff(goOut(adult, "park").pet, rand);
      assert.ok(!park.souvenir || !beachOnly.has(park.souvenir.id));
    }
    assert.ok(atBeach > 0);
  });

  it("帰ってくると、おさんぽしたことになる", () => {
    const child = skipToNextStage(newPet());
    const out = goOut(child, "park").pet;
    const back = comeHome(out).pet;
    assert.equal(back.outing, null);
    assert.equal(back.counts.walk, child.counts.walk + 1);
    assert.equal(back.placeVisits.park, 1);
    assert.ok(back.bond > child.bond);
  });

  it("おでかけ先の犬は眠りに行かず、においをかいで何か見つける", () => {
    let b = createBrain("sleeping", 1.2, { stage: 2, outside: true });
    b = { ...b, clip: "idle", queue: [], mood: "normal" };
    const rand = seeded(5);
    const events: string[] = [];
    const clips = new Map<string, number>();
    for (let t = 0; t < 300; t += 0.1) {
      const r = step(b, 0.1, rand);
      b = r.b;
      events.push(...r.events);
      clips.set(b.clip, (clips.get(b.clip) ?? 0) + 0.1);
    }
    assert.ok(events.includes("sniffFind"));
    assert.equal(clips.get("sleep") ?? 0, 0);
  });
});
