import assert from "node:assert/strict";
import { test } from "node:test";
import { applyJob, failText } from "../src/lib/jobState";
import { baseBreedFor, petCoat, petModel } from "../src/lib/look";
import { planReminders } from "../src/lib/reminders";
import { createPet } from "../src/lib/game";
import { DEFAULT_TRAITS } from "../src/lib/defaults";
import { coatFromTraits, type CoatBands } from "../src/three/coat";
import type { CustomModel } from "../src/lib/types";

const SHIBA: CoatBands = { dark: [0.1, 0.16], light: [0.3, 0.45], ref: [0.09, 0.22, 0.55], main: 1, keepBelow: 0.025, sat: [0.35, 0.5] };
const DACHS: CoatBands = { dark: [0.03, 0.07], light: [0.3, 0.45], ref: [0.008, 0.12, 0.5], main: 0, keepBelow: 0 };

test("差し色が地色より明るいだけなら、濃い所は地色の濃い色（白くしない）", () => {
  const c = coatFromTraits({ coatBase: "#1E1A1A", coatAccent: "#F4F1EC", coatThird: "#F4F1EC", pattern: "chest" }, SHIBA);
  assert.equal(c.mid, "#1E1A1A");
  assert.equal(c.light, "#F4F1EC");
  assert.notEqual(c.dark, "#F4F1EC");
});

test("地色より暗い差し色は濃い所へ、明るい差し色は明るい所へ", () => {
  const c = coatFromTraits({ coatBase: "#C8742E", coatAccent: "#1E1A1A", coatThird: "#F6EBD9", pattern: "tricolor" }, SHIBA);
  assert.deepEqual(c, { dark: "#1E1A1A", mid: "#C8742E", light: "#F6EBD9" });
});

test("単色は地色の濃淡だけ", () => {
  const c = coatFromTraits({ coatBase: "#E2B77A", coatAccent: "#111111", coatThird: "#111111", pattern: "solid" }, SHIBA);
  assert.equal(c.mid, "#E2B77A");
  assert.notEqual(c.dark, "#111111");
});

test("地色が黒いモデル（ダックスフンド）は、地色を濃い所に", () => {
  const c = coatFromTraits({ coatBase: "#5A3A26", coatAccent: "#C08A55", coatThird: "#C08A55", pattern: "saddle" }, DACHS);
  assert.equal(c.dark, "#5A3A26");
  assert.equal(c.mid, "#C08A55");
});

test("もとにする犬種：巻き毛はプードル、短毛で濃い色はダックス、明るい色はダックスにしない", () => {
  assert.equal(baseBreedFor({ ...DEFAULT_TRAITS, fur: "curly", coatBase: "#F4F1EC" }), "poodle");
  assert.equal(baseBreedFor({ ...DEFAULT_TRAITS, fur: "smooth", coatBase: "#1E1A1A" }), "dachshund");
  assert.equal(baseBreedFor({ ...DEFAULT_TRAITS, fur: "smooth", coatBase: "#E2B77A" }), "shiba");
  assert.equal(baseBreedFor({ ...DEFAULT_TRAITS, fur: "fluffy", coatBase: "#1E1A1A" }), "shiba");
});

const base = { src: 1, length: 0.42, adult: 0, key: "baby" as const, coat: SHIBA };
const done: CustomModel = { jobId: "a", status: "done", step: null, uri: "file:///m.glb", error: null, requestedAt: 0, doneAt: 1, seen: false, use: true };

test("専用モデルは、できていて「使う」のときだけ。塗り替えはしない", () => {
  assert.equal(petModel({ custom: null }, base), base);
  assert.equal(petModel({ custom: { ...done, use: false } }, base), base);
  assert.equal(petModel({ custom: { ...done, status: "working" } }, base), base);
  const m = petModel({ custom: done }, base)!;
  assert.equal(m.src, "file:///m.glb");
  assert.equal(m.length, 0.42);
  assert.equal(petCoat({ photo: "data:", traits: DEFAULT_TRAITS }, m), null);
});

test("写真のない子は塗り替えない", () => {
  assert.equal(petCoat({ photo: null, traits: DEFAULT_TRAITS }, base), null);
  assert.ok(petCoat({ photo: "data:", traits: DEFAULT_TRAITS }, base));
});

test("サーバーの状態の反映：できても保存するまでは working（save）", () => {
  const w: CustomModel = { ...done, status: "queued", uri: null, doneAt: null };
  assert.deepEqual([applyJob(w, { status: "working", step: "model", error: null }).step, applyJob(w, { status: "done", step: null, error: null }).status], ["model", "working"]);
  assert.equal(applyJob(w, { status: "failed", step: "check", error: "犬が写っている写真を" }).status, "failed");
  assert.equal(applyJob(done, { status: "failed", step: null, error: "x" }).status, "done");
  assert.match(failText(new Error("Network request failed")), /通信/);
});

test("作っている間にアプリを閉じたら、できあがるころのお知らせを予約", () => {
  const now = Date.now();
  const pet = { ...createPet("ちっち", DEFAULT_TRAITS, "data:", "shiba", now), custom: { ...done, status: "working" as const, requestedAt: now, uri: null } };
  const r = planReminders(pet, now + 60_000).find((x) => x.id === "custom-model");
  assert.ok(r && r.at >= now + 10 * 60_000);
  assert.equal(planReminders({ ...pet, custom: done }, now).find((x) => x.id === "custom-model"), undefined);
});
