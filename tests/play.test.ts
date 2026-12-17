import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { act, createPet } from "../src/lib/game";
import { PRESETS } from "../src/lib/defaults";
import { available, findSouvenir, SOUVENIRS } from "../src/lib/souvenirs";
import { mastered, practice, successRate } from "../src/lib/tricks";
import { unlocked } from "../src/lib/outfits";
import type { Pet } from "../src/lib/types";

const NOON = new Date(2026, 11, 17, 12, 0, 0).getTime();
const newPet = (): Pet => ({ ...createPet("ちっち", PRESETS[0].traits, null, "shiba", NOON), timeOffset: NOON - Date.now() });

describe("しつけ・芸", () => {
  it("練習するほど成功しやすく、9割で「おぼえた」", () => {
    assert.ok(successRate(0) < 0.4);
    assert.ok(successRate(5) > successRate(0));
    assert.ok(!mastered(5));
    assert.ok(mastered(9));
    assert.ok(successRate(100) < 1);
  });

  it("成功すると芸をして、なかよし度が上がる", () => {
    const r = practice(newPet(), "sit", () => 0);
    assert.ok(r.ok);
    assert.equal(r.did, "sit");
    assert.equal(r.pet.tricks.sit, 1);
    assert.equal(r.pet.bond, newPet().bond + 1);
  });

  it("失敗すると首をかしげる（練習回数は増える）", () => {
    const r = practice(newPet(), "paw", () => 0.99);
    assert.ok(!r.ok);
    assert.equal(r.did, "tilt");
    assert.equal(r.pet.tricks.paw, 1);
  });

  it("覚えた日はにっきに書く", () => {
    const p = { ...newPet(), tricks: { sit: 8 } };
    const r = practice(p, "sit", () => 0);
    assert.ok(r.pet.diary.some((d) => d.text.includes("おすわり")));
  });

  it("寝ているときはしない", () => {
    const r = practice({ ...newPet(), sleeping: true }, "sit", () => 0);
    assert.ok(!r.ok);
    assert.equal(r.pet.tricks.sit, undefined);
  });
});

describe("おさんぽのおみやげ", () => {
  it("季節ものはその季節だけ", () => {
    const dec = available(NOON).map((s) => s.id);
    assert.ok(dec.includes("snow"));
    assert.ok(!dec.includes("sakura"));
    const apr = available(new Date(2027, 3, 5, 12).getTime()).map((s) => s.id);
    assert.ok(apr.includes("sakura"));
    assert.ok(!apr.includes("snow"));
  });

  it("いつでも何か見つかる", () => {
    for (let h = 0; h < 24; h++) {
      const t = new Date(2026, 11, 17, h).getTime();
      assert.ok(SOUVENIRS.some((s) => s.id === findSouvenir(t, {}, () => 0.5).id));
    }
  });

  it("おさんぽで図鑑が増える", () => {
    const r = act(newPet(), "walk");
    assert.ok(r.ok);
    const n = Object.values(r.pet.souvenirs).reduce((a, b) => a + b, 0);
    assert.equal(n, 1);
  });
});

describe("きせかえ", () => {
  it("最初は赤い首輪だけ、なかよし度で増える", () => {
    assert.deepEqual(unlocked(0).map((o) => o.id), ["collar-red"]);
    assert.ok(unlocked(200).length > unlocked(30).length);
  });
});
