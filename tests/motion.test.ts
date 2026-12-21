import assert from "node:assert/strict";
import test from "node:test";
import * as THREE from "three";
import { breath, carryPhase, earAngles, exert, lookPitch, newEars, stepEars, sway } from "../src/three/motion";
import { gaitTimeScale, makeTurnClip, restorePose, savePose, smoothNeckWeights, strideSpeed } from "../src/three/rigTune";

test("呼吸：ふだんはゆっくり小さく、走ったあとは速く大きく、しばらくでおさまる", () => {
  const peak = (lv: number) => Math.max(...Array.from({ length: 400 }, (_, i) => Math.abs(breath(i / 100, lv))));
  assert.ok(peak(0) < 0.015 && peak(0) > 0.005);
  assert.ok(peak(1) > peak(0) * 2.5);
  let lv = 0;
  for (let i = 0; i < 300; i++) lv = exert(lv, true, 1 / 30);
  assert.equal(lv, 1);
  for (let i = 0; i < 30 * 7; i++) lv = exert(lv, false, 1 / 30);
  assert.equal(lv, 0);
});

test("止まっているときのゆれは小さく、なめらか", () => {
  let prev = sway(0, 0.3);
  for (let i = 1; i < 600; i++) {
    const s = sway(i / 30, 0.3);
    assert.ok(Math.abs(s.roll) < 0.03 && Math.abs(s.yaw) < 0.06 && Math.abs(s.pitch) < 0.035);
    assert.ok(Math.abs(s.yaw - prev.yaw) < 0.01, "ゆれが急に変わった");
    prev = s;
  }
});

test("顔を上げる角度：カメラが上なら上を向くが、上げすぎない", () => {
  assert.ok(lookPitch(0.3, 1.2, 1.5) > 0.4);
  assert.equal(lookPitch(0.3, 5, 0.5), 0.45);
  assert.ok(lookPitch(0.3, 0.3, 1) === 0);
  assert.equal(lookPitch(0.3, 1, 0), 0);
});

test("耳：ときどき片方がピクッと動いて、すぐ戻る", () => {
  let seed = 3;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  let e = newEars(0);
  let twitches = 0;
  let max = 0;
  let last = 0;
  for (let i = 0; i < 30 * 30; i++) {
    const t = i / 30;
    const before = e.start;
    e = stepEars(e, t, rand);
    if (e.start !== before) twitches++;
    const [l, r] = earAngles(e, t);
    max = Math.max(max, l, r);
    assert.ok(l >= 0 && r >= 0);
    last = l + r;
  }
  assert.ok(twitches >= 3 && twitches <= 12, `${twitches}`);
  assert.ok(max > 0.25 && max <= 0.35 + 1e-9);
  assert.equal(earAngles(e, e.start + 0.5)[0] + earAngles(e, e.start + 0.5)[1], 0);
  void last;
});

test("歩く⇔走るの切り替えは、足の運びを引きつぐ", () => {
  assert.equal(carryPhase("walk", "run", 1.3).toFixed(2), "0.30");
  assert.equal(carryPhase("sit", "walk", 0.5), 0);
  assert.equal(carryPhase("walk", "sit", 0.5), 0);
});

/** 1本の帯（首）を、胸・首・頭の3本の骨で動かす形 */
function neckStrip() {
  const pos: number[] = [];
  const idx: number[] = [];
  const si: number[] = [];
  const sw: number[] = [];
  const N = 30;
  for (let i = 0; i <= N; i++) {
    for (const x of [0, 1]) {
      pos.push(x, 0, i / N);
      // 首と頭の境で重みがぱっと切り替わる（直す前の状態）
      const bone = i < 10 ? 0 : i < 20 ? 1 : 2;
      si.push(bone, 3, 0, 0);
      sw.push(1, 0, 0, 0);
    }
    if (i < N) {
      const a = i * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  // 先に別の骨（足）で動く所を 1 か所
  si[0] = 3;
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(si, 4));
  g.setAttribute("skinWeight", new THREE.Float32BufferAttribute(sw, 4));
  g.setIndex(idx);
  return g;
}

test("首の重みをなじませる：境目がなめらかになり、重みの合計は1のまま、1回だけ直す", () => {
  const g = neckStrip();
  const w = (v: number, bone: number) => {
    const si = g.getAttribute("skinIndex"), sw = g.getAttribute("skinWeight");
    let s = 0;
    for (let j = 0; j < 4; j++) if (si.getComponent(v, j) === bone) s += sw.getComponent(v, j);
    return s;
  };
  assert.equal(w(19 * 2, 2), 0);
  assert.ok(smoothNeckWeights(g, [0, 1, 2]));
  // 境目のとなりにも、となりの骨の重みが少し入る
  assert.ok(w(19 * 2, 2) > 0.05 && w(19 * 2, 2) < 0.5, `${w(19 * 2, 2)}`);
  assert.ok(w(21 * 2, 1) > 0.05);
  // 遠い所は変わらない
  assert.ok(w(29 * 2, 2) > 0.99);
  // 合計は 1
  for (let v = 0; v < g.getAttribute("position").count; v++) {
    let s = 0;
    for (let j = 0; j < 4; j++) s += g.getAttribute("skinWeight").getComponent(v, j);
    assert.ok(Math.abs(s - 1) < 1e-5);
  }
  // 足の骨で動く所はそのまま
  assert.equal(g.getAttribute("skinIndex").getComponent(0, 0), 3);
  assert.equal(smoothNeckWeights(g, [0, 1, 2]), false);
});

/** 前へ歩く 4 本足の動き（足先が床にある間、一定の速さで後ろへ動く） */
function walker(stance = 0.2) {
  const root = new THREE.Group();
  const feet = [0, 1].map((i) => {
    const f = new THREE.Bone();
    f.name = `foot${i}`;
    root.add(f);
    return f;
  });
  const T = 1;
  const n = 20;
  const times: number[] = [];
  const v0: number[] = [];
  const v1: number[] = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    times.push(u * T);
    // 前半は床で後ろへ（z が減る）、後半は浮いて前へ戻る
    const at = (ph: number) => {
      const p = (u + ph) % 1;
      return p < 0.5 ? [0, 0, stance / 2 - (p / 0.5) * stance] : [0, 0.05 * Math.sin(((p - 0.5) / 0.5) * Math.PI), -stance / 2 + ((p - 0.5) / 0.5) * stance];
    };
    v0.push(...at(0));
    v1.push(...at(0.5));
  }
  const clip = new THREE.AnimationClip("walk", T, [
    new THREE.VectorKeyframeTrack("foot0.position", times, v0),
    new THREE.VectorKeyframeTrack("foot1.position", times, v1),
  ]);
  return { root, feet, clip };
}

test("歩く動きで、床に着いた足が後ろへ動く速さを測る", () => {
  const { root, feet, clip } = walker(0.2);
  const v = strideSpeed(root, clip, feet);
  // 0.5 秒で 0.2 動く → 0.4/秒
  assert.ok(Math.abs(v - 0.4) < 0.05, `${v}`);
  // 体の速さに合わせた動きの速さ
  assert.ok(Math.abs(gaitTimeScale(0.4, v, 1, 9) - 1) < 0.15);
  assert.ok(Math.abs(gaitTimeScale(0.2, v, 1, 9) - 0.5) < 0.1);
  assert.equal(gaitTimeScale(0.01, v, 1, 9), 0.4);
  assert.equal(gaitTimeScale(0.3, 0, 1, 0.8), 0.8);
});

test("その場の足ぶみ：足の振りが小さくなり、長さは同じ", () => {
  const { clip } = walker(0.2);
  const rest = new Map([
    ["foot0", { q: new THREE.Quaternion(), p: new THREE.Vector3() }],
    ["foot1", { q: new THREE.Quaternion(), p: new THREE.Vector3() }],
  ]);
  const turn = makeTurnClip(clip, rest);
  assert.equal(turn.name, "turn");
  assert.equal(turn.duration, clip.duration);
  const range = (c: THREE.AnimationClip) => {
    const v = c.tracks[0].values;
    const z = Array.from({ length: v.length / 3 }, (_, i) => v[i * 3 + 2]);
    return Math.max(...z) - Math.min(...z);
  };
  // 足先の名前は foot で始まるので足の扱い（半分）
  assert.ok(Math.abs(range(turn) - range(clip) * 0.5) < 1e-6);
});

test("動かない骨（値が一定の動き）に毎コマ回転を足しても、たまっていかない", () => {
  const root = new THREE.Group();
  const neck = new THREE.Bone();
  neck.name = "neck";
  root.add(neck);
  // 書き出した GLB と同じ、値が一定のとき（キー 2 つ、STEP）
  const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), 0.3);
  const track = new THREE.QuaternionKeyframeTrack("neck.quaternion", [0, 1], [...q.toArray(), ...q.toArray()], THREE.InterpolateDiscrete);
  const run = (fix: boolean) => {
    neck.quaternion.identity();
    const mixer = new THREE.AnimationMixer(root);
    mixer.clipAction(new THREE.AnimationClip("wag", 1, [track])).play();
    const pose = new Map<THREE.Object3D, THREE.Quaternion>();
    const add = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), 0.05);
    for (let i = 0; i < 60; i++) {
      if (fix) restorePose(pose);
      mixer.update(1 / 30);
      if (fix) savePose(pose, [neck]);
      neck.quaternion.premultiply(add);
    }
    return neck.quaternion.angleTo(q);
  };
  // 戻さないと 60 コマぶんたまる（three.js の仕組みの確認）
  assert.ok(run(false) > 1);
  // 戻せば、足した 1 コマぶんだけ
  assert.ok(Math.abs(run(true) - 0.05) < 1e-3, `${run(true)}`);
});

test("鼻先の向き：横を向いた頭を測る", async () => {
  const { snoutYaw, bindUpAxis } = await import("../src/three/rigTune");
  // 頭の骨（付け根 z=0）と、右（-X）へ 20° 向いた細長い頭
  const head = new THREE.Bone();
  head.name = "head";
  const root = new THREE.Bone();
  root.name = "root";
  root.add(head);
  const a = (-20 * Math.PI) / 180;
  const pos: number[] = [];
  for (let i = 0; i <= 40; i++) {
    const r = i / 40;
    for (const w of [-0.01, 0.01]) pos.push(Math.sin(a) * r + Math.cos(a) * w, 0, Math.cos(a) * r - Math.sin(a) * w);
  }
  const n = pos.length / 3;
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(Array.from({ length: n }, () => [1, 0, 0, 0]).flat(), 4));
  g.setAttribute("skinWeight", new THREE.Float32BufferAttribute(Array.from({ length: n }, () => [1, 0, 0, 0]).flat(), 4));
  const mesh = new THREE.SkinnedMesh(g, new THREE.MeshBasicMaterial());
  mesh.add(root);
  mesh.bind(new THREE.Skeleton([root, head]));
  const yaw = snoutYaw(mesh);
  assert.ok(Math.abs(yaw - a) < 0.03, `${(yaw * 180) / Math.PI}`);
  const ax = bindUpAxis(mesh, "head")!;
  assert.ok(Math.abs(ax.y - 1) < 1e-6);
});

test("においを嗅ぐ：ときどき始まり、走ったり飼い主を見たりしたらすぐやめる", async () => {
  const { newSniff, stepSniff, headLead } = await import("../src/three/motion");
  let seed = 5;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  let s = newSniff(0);
  let on = 0;
  for (let i = 0; i < 30 * 60; i++) {
    s = stepSniff(s, i / 30, true, rand);
    if (i / 30 < s.until) on++;
  }
  // 1 分のうち、嗅いでいるのは 1〜4 割ほど
  assert.ok(on / 1800 > 0.1 && on / 1800 < 0.4, `${on / 1800}`);
  s = { until: 100, next: 200 };
  s = stepSniff(s, 50, false, rand);
  assert.equal(s.until, 50);
  // 頭が先に行き先を向く（向きの差の 8 割、上限あり）
  assert.ok(Math.abs(headLead(0, 0.5) - 0.4) < 1e-9);
  assert.equal(headLead(0, 3), 0.6);
  assert.equal(headLead(0, -3), -0.6);
});

test("小走り：前足だけ 1/4 周ずれて、対角の後ろ足とそろう", async () => {
  const { makeTrotClip } = await import("../src/three/rigTune");
  // 4 本の足の前後の振り（sin）。歩き：左後 0、左前 1/4、右後 1/2、右前 3/4 周
  const T = 1;
  const times = Array.from({ length: 41 }, (_, i) => (i / 40) * T);
  const leg = (name: string, off: number) =>
    new THREE.NumberKeyframeTrack(`${name}.position[x]`, times, times.map((t) => Math.sin(2 * Math.PI * (t / T + off))));
  const walk = new THREE.AnimationClip("walk", T, [leg("thighL", 0), leg("upperarmL", 0.25), leg("thighR", 0.5), leg("upperarmR", 0.75)]);
  const trot = makeTrotClip(walk, new Map());
  const v = (name: string) => trot.tracks.find((t) => t.name.startsWith(name))!.values;
  for (let i = 0; i < times.length; i++) {
    // 左前と右後ろ、右前と左後ろがそろう
    assert.ok(Math.abs(v("upperarmL")[i] - v("thighR")[i]) < 0.02, `LF/RH ${i}`);
    assert.ok(Math.abs(v("upperarmR")[i] - v("thighL")[i]) < 0.02, `RF/LH ${i}`);
  }
  assert.equal(trot.name, "trot");
});
