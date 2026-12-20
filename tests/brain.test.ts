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

test("ベッドのふちを体ごと突き抜けない（鼻先やおしりも入らない）。行き先がベッドの奥でも、まわりの届く所へ行く", () => {
  const bed = ROOM.obstacles[1];
  for (const size of [0.7, 1, 1.4]) {
    for (const at of [{ x: -1.05, z: -1.05 }, { x: -1.45, z: -0.6 }, { x: -0.8, z: -0.4 }, { x: -1.4, z: -1.05 }]) {
      let b: BrainState = { ...createBrain("normal", size), pos: { x: 0.3, z: 0.4 } };
      b = command(b, { type: "call", at });
      let seed = 3;
      const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
      let sat = false;
      for (let i = 0; i < 450; i++) {
        b = step(b, 1 / 30, rand).b;
        if (b.clip === "sit") sat = true;
        assert.ok(dist(b.pos, bed) >= bed.r + 0.22 * size - 1e-6, `ベッドのふちに体が入った (size ${size}, ${i})`);
      }
      assert.ok(sat, `たどり着けずに歩き続けている (size ${size}, ${JSON.stringify(at)})`);
    }
  }
});

test("ボールがベッドの方へ飛んでも、ベッドの外で拾う", () => {
  const b = command(createBrain("happy"), { type: "play", ball: { x: -1.05, z: -0.6 } });
  const r = run(b, 12);
  assert.ok(r.at.pickBall, "拾う");
  assert.ok(dist(r.at.pickBall!, ROOM.bed) > 0.6);
});

test("寝に行くときは部屋の側から入り、起きて出るときに瞬間移動しない", () => {
  let b: BrainState = { ...createBrain("normal"), pos: { x: -1.3, z: -1.05 + 0.0 } };
  b = { ...b, pos: { x: 0.2, z: -0.95 } };
  b = command(b, { type: "sleep" });
  let seed = 5;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  let prev = b.pos;
  for (let i = 0; i < 600; i++) {
    b = step(b, 1 / 30, rand).b;
    assert.ok(dist(b.pos, prev) < 0.06, `ぱっと動いた (${i})`);
    prev = b.pos;
  }
  assert.equal(b.clip, "sleep");
  b = command(setMood(b, "normal"), { type: "call", at: { x: 0.6, z: 0.6 } });
  for (let i = 0; i < 300; i++) {
    b = step(b, 1 / 30, rand).b;
    assert.ok(dist(b.pos, prev) < 0.06, `ベッドから出るときにぱっと動いた (${i})`);
    prev = b.pos;
  }
  assert.ok(dist(b.pos, { x: 0.6, z: 0.6 }) < 0.15);
});

test("向き直るときは、すわったまま回らずに足ぶみして、ゆっくり向きを変える", () => {
  // カメラに背を向けた状態で、すわってこちらを見る
  let b: BrainState = { ...createBrain("normal"), yaw: Math.PI };
  b = { ...b, queue: [], nextWhim: 1e9 };
  b = command(b, { type: "trick", trick: "sit" });
  let seed = 9;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  let prevYaw = b.yaw;
  let sawTurnWalking = false;
  for (let i = 0; i < 300; i++) {
    b = step(b, 1 / 30, rand).b;
    const dy = Math.abs(Math.atan2(Math.sin(b.yaw - prevYaw), Math.cos(b.yaw - prevYaw)));
    if (b.clip === "sit") assert.ok(dy < 1e-6, `すわったまま回った (${i})`);
    if (dy > 0 && (b.clip === "turn" || b.clip === "walk")) sawTurnWalking = true;
    assert.ok(dy <= 3.2 / 30 + 1e-6, `回るのが速すぎる (${i})`);
    prevYaw = b.yaw;
  }
  assert.ok(sawTurnWalking);
});

test("その場で向き直るときは、足ぶみ（turn）の動きで回る", () => {
  // もう前に来ていて、カメラに背を向けている
  let b: BrainState = { ...createBrain("normal"), pos: { x: 0, z: 0.75 }, yaw: Math.PI };
  b = { ...b, queue: [], nextWhim: 1e9 };
  b = command(b, { type: "trick", trick: "sit" });
  let turned = 0;
  let prevYaw = b.yaw;
  for (let i = 0; i < 120; i++) {
    b = step(b, 1 / 30, () => 0.5).b;
    if (b.yaw !== prevYaw && b.clip === "turn") turned++;
    prevYaw = b.yaw;
  }
  assert.ok(turned > 10, `${turned}`);
});
