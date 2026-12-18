import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { BREEDS, heightOf, normalizeBreed } from "../src/lib/breeds";
import { createPet } from "../src/lib/game";
import { LOW, STATS, topNeed } from "../src/lib/needs";
import type { Pet } from "../src/lib/types";

const ROOT = path.join(__dirname, "..");
const files = (dir: string): string[] =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? files(path.join(dir, d.name)) : [path.join(dir, d.name)]));

describe("写真版はもうない", () => {
  it("写真の素材・写真の表示部品・写真への切りかえが、どこにも残っていない", () => {
    assert.equal(fs.existsSync(path.join(ROOT, "assets/dogs")), false);
    assert.equal(fs.existsSync(path.join(ROOT, "src/media")), false);
    assert.equal(fs.existsSync(path.join(ROOT, "src/components/PhotoStage.tsx")), false);
    const banned = [/media\/catalog/, /PhotoStage/, /assets\/dogs/, /pickShot/, /写真で見る/, /DEMO_DOGS/];
    for (const f of files(path.join(ROOT, "src")).filter((f) => /\.(ts|tsx)$/.test(f))) {
      const src = fs.readFileSync(f, "utf8");
      for (const b of banned) assert.equal(b.test(src), false, `${path.relative(ROOT, f)} に ${b} が残っている`);
    }
  });
});

describe("犬種", () => {
  it("3種類。どれも子犬とおとなの専用の3Dモデルがあり、紹介画像がある", () => {
    assert.deepEqual(
      BREEDS.map((b) => b.id),
      ["shiba", "poodle", "dachshund"],
    );
    const models = fs.readFileSync(path.join(ROOT, "src/three/models.ts"), "utf8");
    const table = models.slice(models.indexOf("const MODELS"));
    for (const b of BREEDS) {
      assert.match(table, new RegExp(`\\b${b.id}:`), `${b.id} のモデルがない`);
      assert.ok(fs.existsSync(path.join(ROOT, `assets/breeds/${b.id}.jpg`)), `${b.id} の画像がない`);
      for (const f of [`${b.id}.glb`, `${b.id}_adult.glb`]) assert.match(models, new RegExp(`assets/models/${f}`), `${f} を使っていない`);
      assert.ok(fs.existsSync(path.join(ROOT, `assets/models/${b.id}_adult.glb`)));
    }
  });
  it("背くらべは犬種の体高に合わせる（トイプードル・ダックスは柴犬より低い）", () => {
    assert.equal(heightOf("shiba"), 1);
    assert.ok(heightOf("poodle") < 1 && heightOf("dachshund") < heightOf("poodle"));
    const p = createPet("ちっち", BREEDS[2].traits, null, "dachshund", Date.now());
    const s = createPet("ちっち", BREEDS[0].traits, null, "shiba", Date.now());
    assert.ok(p.heights[0].cm < s.heights[0].cm);
  });
  it("知らない犬種（前の版の写真の子など）は柴犬になる", () => {
    assert.equal(normalizeBreed("golden"), "shiba");
    assert.equal(normalizeBreed(undefined), "shiba");
    assert.equal(normalizeBreed("dachshund"), "dachshund");
  });
});

describe("ようす（ステータス）の説明", () => {
  const pet = (stats: Partial<Pet["stats"]>, sleeping = false): Pet => {
    const p = createPet("ちっち", BREEDS[0].traits, null, "shiba", Date.now());
    return { ...p, sleeping, stats: { ...p.stats, hunger: 90, happy: 90, clean: 90, energy: 90, ...stats } };
  };
  it("4つすべてに、名前・意味・減り方・少ないとき・上げ方がある", () => {
    assert.deepEqual(STATS.map((s) => s.key).sort(), ["clean", "energy", "happy", "hunger"]);
    for (const s of STATS) {
      for (const t of [s.label, s.means, s.drops, s.low]) assert.ok(t.length > 1);
      assert.ok(s.raise.length > 0);
    }
  });
  it("足りないものがなければ、お知らせしない", () => {
    assert.equal(topNeed(pet({})), null);
    assert.equal(topNeed(pet({ hunger: LOW })), null);
  });
  it("いちばん少ないものを知らせ、そのお世話をすすめる", () => {
    assert.deepEqual(topNeed(pet({ hunger: 20, clean: 10 })), { stat: "clean", action: "bath", text: "体がよごれてきた" });
    assert.equal(topNeed(pet({ hunger: 5 }))!.action, "feed");
    assert.equal(topNeed(pet({ energy: 5 }))!.action, "sleep");
  });
  it("げんきがないときに「あそぶ」はすすめない。ねているときは知らせない", () => {
    assert.equal(topNeed(pet({ happy: 10, energy: 15 }))!.action, "pet");
    assert.equal(topNeed(pet({ happy: 10, energy: 40 }))!.action, "play");
    assert.equal(topNeed(pet({ happy: 10, energy: 19, hunger: 9 }))!.action, "feed");
    assert.equal(topNeed(pet({ hunger: 0 }, true)), null);
  });
});
