import assert from "node:assert/strict";
import { test } from "node:test";
import { cameraFor, DEFAULT_VIEW, normalizeView, tiltStep, ZOOM_MAX, ZOOM_MIN, zoomStep } from "../src/three/view";

const close = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-9, `${a} != ${b}`);

test("既定の見え方は、これまでのカメラの位置と同じ", () => {
  for (const size of [0.45, 0.7, 1, 1.4]) {
    for (const dog of [{ x: 0, z: 0 }, { x: 1.4, z: -0.8 }, { x: -0.3, z: 1.6 }]) {
      for (const floorY of [0, 0.05]) {
        const { position, target } = cameraFor(dog, size, floorY, DEFAULT_VIEW);
        close(position.x, Math.max(-1.2, Math.min(1.2, dog.x * 0.75)));
        // これまでの式は高さを床の高さに関係なく 0.42 + 0.32×大きさ にしていた。床が上がったぶんだけ一緒に上がる
        close(position.y, 0.42 + 0.32 * size + 0);
        close(position.z, Math.min(2.7, dog.z + 0.8 + 0.75 * size));
        close(target.y, floorY + 0.15 * size);
      }
    }
  }
});

test("ズームで近く・遠く、見おろすと高く手前に", () => {
  const dog = { x: 0, z: -0.5 };
  const base = cameraFor(dog, 1, 0, DEFAULT_VIEW).position;
  const near = cameraFor(dog, 1, 0, { zoom: 0.7, tilt: 0 }).position;
  const far = cameraFor(dog, 1, 0, { zoom: 1.4, tilt: 0 }).position;
  assert.ok(near.z < base.z && near.y < base.y);
  assert.ok(far.z > base.z && far.y > base.y);
  const top = cameraFor(dog, 1, 0, { zoom: 1, tilt: 1 }).position;
  assert.ok(top.y > base.y * 2 && top.z < base.z);
  // 手前の壁より外には出ない
  assert.ok(cameraFor({ x: 0, z: 2 }, 1.4, 0, { zoom: ZOOM_MAX, tilt: 0 }).position.z <= 2.7);
});

test("見え方の値は範囲に収め、壊れた保存値は既定に戻す", () => {
  assert.deepEqual(normalizeView(undefined), DEFAULT_VIEW);
  assert.deepEqual(normalizeView({ zoom: Number.NaN, tilt: 9 }), { zoom: 1, tilt: 1 });
  let v = DEFAULT_VIEW;
  for (let i = 0; i < 20; i++) v = zoomStep(v, 1);
  assert.equal(v.zoom, ZOOM_MIN);
  for (let i = 0; i < 20; i++) v = zoomStep(v, -1);
  assert.equal(v.zoom, ZOOM_MAX);
  v = tiltStep(tiltStep(DEFAULT_VIEW, 1), 1);
  assert.equal(v.tilt, 0.5);
  assert.equal(tiltStep({ zoom: 1, tilt: 1 }, 1).tilt, 1);
});

test("もっと引ける：手前の壁に当たっても、引くほど上から広く見える", () => {
  const dog = { x: 0, z: 1.2 };
  const base = cameraFor(dog, 1, 0, DEFAULT_VIEW);
  const far = cameraFor(dog, 1, 0, { zoom: ZOOM_MAX, tilt: 0 });
  const dist = (c: typeof base) => Math.hypot(c.position.y - c.target.y, c.position.z - c.target.z);
  assert.ok(far.position.z <= 2.7 + 1e-9);
  assert.ok(dist(far) > dist(base) * 1.6, `${dist(far)} vs ${dist(base)}`);
  assert.ok(far.position.y <= 2.6 + 1e-9);
  assert.ok(ZOOM_MAX >= 2.4);
});
