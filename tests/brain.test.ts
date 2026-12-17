import assert from "node:assert/strict";
import { test } from "node:test";
import { command, createBrain, dist, ROOM, setMood, step, type BrainEvent, type BrainState } from "../src/three/brain";

/** 決まった乱数で、秒数ぶん進める */
function run(b: BrainState, secs: number, dt = 1 / 30) {
  let seed = 1;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const events: BrainEvent[] = [];
  const at: Partial<Record<BrainEvent, BrainState["pos"]>> = {};
  for (let t = 0; t < secs; t += dt) {
    const r = step(b, dt, rand);
    b = r.b;
    events.push(...r.events);
    for (const e of r.events) at[e] = b.pos;
  }
  return { b, events, at };
}

test("ごはん: 皿まで行って食べ、食べ終わりを知らせる", () => {
  const b = command(createBrain("normal"), { type: "feed" });
  const mid = run(b, 3.5);
  assert.ok(dist(mid.b.pos, ROOM.bowl) < 0.4, "皿のそばにいる");
  assert.equal(mid.b.clip, "eat");
  const end = run(mid.b, 5);
  assert.ok(end.events.includes("ateFood"));
});

test("ボール: 取りに行って、くわえて、手前に戻って置く", () => {
  const b = command(createBrain("happy"), { type: "play", ball: { x: 1.2, z: -0.9 } });
  const r = run(b, 10);
  const i = r.events.indexOf("pickBall");
  assert.ok(i >= 0 && r.events.indexOf("dropBall") > i);
  assert.ok(dist(r.at.pickBall!, { x: 1.2, z: -0.9 }) < 0.1, "ボールの所でくわえる");
  assert.ok(dist(r.at.dropBall!, ROOM.front) < 0.1, "手前で置く");
});

test("部屋の外には出ない", () => {
  const b = command(createBrain("normal"), { type: "call", at: { x: 9, z: -9 } });
  const r = run(b, 12);
  assert.ok(r.b.pos.x <= ROOM.maxX && r.b.pos.z >= ROOM.minZ);
});

test("眠くなるとベッドで寝て、起こすと起きる", () => {
  let b = setMood(createBrain("normal"), "sleeping");
  b = run(b, 15).b;
  assert.equal(b.clip, "sleep");
  assert.ok(dist(b.pos, ROOM.bed) < 0.1);
  b = run(setMood(b, "normal"), 0.5).b;
  assert.notEqual(b.clip, "sleep");
});

test("何も頼まなくても、気まぐれに動く", () => {
  const r = run(createBrain("happy"), 60);
  assert.ok(dist(r.b.pos, { x: 0, z: 0.1 }) > 0.05 || r.b.clip !== "idle");
});

test("ごはん皿やベッドを突き抜けない（寝に行くときはベッドに入る）", () => {
  let b: BrainState = { ...createBrain("normal"), pos: { x: -1.05, z: 0.4 } };
  b = command(b, { type: "call", at: { x: -1.05, z: -1.05 } });
  let seed = 7;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const bed = ROOM.obstacles[1];
  for (let i = 0; i < 300; i++) {
    b = step(b, 1 / 30, rand).b;
    assert.ok(dist(b.pos, bed) >= bed.r + 0.09, `ベッドに入っていない (${i})`);
  }
  b = run(setMood(b, "sleeping"), 15).b;
  assert.ok(dist(b.pos, ROOM.bed) < 0.1);
});

test("大きくなると壁から離れる", () => {
  const big = command(createBrain("normal", 1.6), { type: "call", at: { x: 9, z: -9 } });
  const r = run(big, 12);
  assert.ok(r.b.pos.z >= ROOM.minZ + 0.2);
});
