import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { act, createPet, migrate } from "../src/lib/game";
import { PRESETS } from "../src/lib/defaults";
import { buy, CARE_CAP, dailyBonus, DUP_REFUND, gacha, GACHA_PRICE, giveSnack, place, SHOP, START_BONES } from "../src/lib/shop";
import { canWear, outfitById } from "../src/lib/outfits";
import type { Pet } from "../src/lib/types";

const NOON = new Date(2026, 11, 17, 12, 0, 0).getTime();
const newPet = (): Pet => ({ ...createPet("ちっち", PRESETS[0].traits, null, "shiba", NOON), timeOffset: NOON - Date.now() });
// mulberry32（となり合う値の相関が小さい）
const seeded = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const rich = (p: Pet, bones = 5000): Pet => ({ ...p, wallet: { ...p.wallet, bones } });

describe("ほねとショップ", () => {
  it("むかえた日に、ほねを少し持っている。古いデータにも足される", () => {
    const p = newPet();
    assert.equal(p.wallet.bones, START_BONES);
    const { wallet, owned, snacks, room, ...old } = p;
    void wallet, owned, snacks, room;
    const m = migrate(old)!;
    assert.equal(m.wallet.bones, START_BONES);
    assert.deepEqual(m.room, { bed: null, rug: null, toy: null });
  });

  it("お世話でほねがたまるが、1日の上限がある", () => {
    let p = rich(newPet(), 0);
    for (let i = 0; i < 40; i++) p = act({ ...p, stats: { hunger: 10, happy: 10, clean: 10, energy: 100 }, sleeping: false }, i % 2 ? "pet" : "bath").pet;
    // できたことのぶんを除いたお世話のぶんは上限まで
    assert.equal(p.wallet.care, CARE_CAP);
  });

  it("毎日のボーナスは1日1回", () => {
    const p = { ...newPet(), wallet: { ...newPet().wallet, bonusDay: "" } };
    const a = dailyBonus(p);
    assert.ok(a.got >= 30);
    assert.equal(dailyBonus(a.pet).got, 0);
  });

  it("買うとほねが減る。足りなければ買えない。きせかえは二度買えない", () => {
    const p = newPet();
    const r = buy(p, "collar-pink");
    assert.ok(r.ok);
    assert.equal(r.pet.wallet.bones, START_BONES - 100);
    assert.ok(canWear(outfitById("collar-pink")!, 0, r.pet.owned));
    assert.equal(buy(r.pet, "collar-pink").ok, false);
    assert.equal(buy({ ...p, wallet: { ...p.wallet, bones: 10 } }, "bed-mint").ok, false);
    // ガチャ限定は買えない
    assert.equal(buy(rich(p), "bed-navy").ok, false);
    // 持っていないショップのきせかえは着られない
    assert.equal(canWear(outfitById("collar-pink")!, 999, []), false);
  });

  it("おやつは買った数だけあげられ、ごきげんとなかよし度が上がる", () => {
    let p = rich(newPet());
    p = buy(p, "snack-cake").pet;
    assert.equal(p.snacks["snack-cake"], 1);
    const before = { ...p, stats: { ...p.stats, happy: 20 } };
    const r = giveSnack(before, "snack-cake");
    assert.ok(r.ok);
    assert.ok(r.pet.stats.happy > 20 && r.pet.bond > before.bond);
    assert.equal(r.pet.snacks["snack-cake"], 0);
    assert.equal(giveSnack(r.pet, "snack-cake").ok, false);
  });

  it("おへやの物は持っているときだけ置ける", () => {
    let p = rich(newPet());
    assert.equal(place(p, "toy", "toy-duck").room.toy, null);
    p = buy(p, "toy-duck").pet;
    p = place(p, "toy", "toy-duck");
    assert.equal(p.room.toy, "toy-duck");
    assert.equal(place(p, "bed", "toy-duck").room.bed, null);
  });

  it("ガチャは100ほね。めずらしいほど出にくく、かぶりはほねに戻る", () => {
    let p = rich(newPet(), GACHA_PRICE * 400);
    const rand = seeded(11);
    const hist = { 1: 0, 2: 0, 3: 0 };
    let dups = 0;
    for (let i = 0; i < 400; i++) {
      const before = p.wallet.bones;
      const r = gacha(p, rand);
      assert.ok(r.ok && r.item);
      hist[r.item!.rarity]++;
      if (r.dup) {
        dups++;
        assert.equal(r.pet.wallet.bones, before - GACHA_PRICE + DUP_REFUND);
      }
      p = r.pet;
    }
    assert.ok(hist[1] > hist[2] && hist[2] > hist[3] && hist[3] > 0);
    assert.ok(dups > 0);
    // 400回まわせば、ガチャ限定のものもそろう
    for (const i of SHOP.filter((x) => x.price === null)) assert.ok(p.owned.includes(i.id), i.id);
    assert.equal(gacha({ ...p, wallet: { ...p.wallet, bones: 50 } }, rand).ok, false);
  });
});
