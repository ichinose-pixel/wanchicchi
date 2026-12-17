import assert from "node:assert/strict";
import { test } from "node:test";
import { growth } from "../src/three/models";

test("毎日少しずつ大きくなり、おとなの体つきに近づく", () => {
  let prev = growth(0);
  for (let d = 0.5; d <= 60; d += 0.5) {
    const g = growth(d);
    assert.ok(g.size >= prev.size && g.adult >= prev.adult, `${d}日目`);
    prev = g;
  }
  assert.equal(growth(0).adult, 0);
  assert.equal(growth(100).adult, 1);
  assert.ok(growth(30).size > 1.5);
});
