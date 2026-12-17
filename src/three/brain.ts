/**
 * 3Dの犬のふるまい（どこへ歩くか、いつ座るか、お世話にどう反応するか）。
 * 描画から切り離した純粋なロジック。毎フレーム step() を呼ぶと、位置・向き・再生する動きが決まる。
 */
import type { Mood } from "../lib/types";

/** GLB に入っている動きの名前（scripts/dog3d/rig.py と同じ） */
export type Clip = "idle" | "walk" | "run" | "sit" | "lie" | "sleep" | "eat" | "wag" | "shake" | "paw" | "bow";

/** しつけ・芸（src/lib/tricks.ts と同じ）。tilt は「わからなくて首をかしげる」 */
export type Trick = "sit" | "down" | "paw" | "wait" | "spin" | "tilt";

export type Vec = { x: number; z: number };

/** 部屋の中で犬が動ける範囲と、物の置き場所（メートル） */
export const ROOM = {
  minX: -1.5,
  maxX: 1.5,
  minZ: -1.1,
  maxZ: 1.0,
  /** カメラの正面（呼ぶ・おやつ） */
  front: { x: 0, z: 0.75 },
  bowl: { x: 1.05, z: 0.35 },
  bed: { x: -1.05, z: -0.6 },
  door: { x: -1.4, z: 0.5 },
  /** よけて通る物（中心と半径）。ベッドは寝に行くときだけ入る */
  obstacles: [
    { x: 1.05, z: 0.35, r: 0.13 }, // ごはん皿
    { x: -1.05, z: -0.6, r: 0.42 }, // ベッド
    { x: 1.75, z: -1.1, r: 0.22 }, // 観葉植物
    { x: -1.75, z: -1.15, r: 0.3 }, // 小さな棚
  ],
};

export type Command =
  | { type: "call"; at: Vec }
  | { type: "pet" }
  | { type: "feed" }
  | { type: "treat" }
  | { type: "play"; ball: Vec }
  | { type: "walk" }
  | { type: "bath" }
  | { type: "sleep" }
  | { type: "wake" }
  | { type: "trick"; trick: Trick };

/** いまやっていること */
type Task =
  | { kind: "rest"; clip: Clip; secs: number; until?: number; face?: Vec }
  | { kind: "go"; to: Vec; run: boolean; then: Task[] }
  | { kind: "event"; name: BrainEvent; then?: never }
  /** その場でくるっと一回転 */
  | { kind: "spin"; left: number };

/** 描画側に知らせる出来事（ボールをくわえる、ごはんを食べ終える など） */
export type BrainEvent = "pickBall" | "dropBall" | "ateFood" | "bubbles" | "lapDone";

export type BrainState = {
  pos: Vec;
  /** 向き（ラジアン。0 で +z＝カメラの方を向く） */
  yaw: number;
  clip: Clip;
  queue: Task[];
  /** 気まぐれ行動を次に決める時刻（秒） */
  nextWhim: number;
  mood: Mood;
  /** 経過時間（秒） */
  t: number;
  /** 体の大きさ（子犬のモデルを 1 とした倍率）。壁や物との距離、歩く速さに使う */
  size: number;
};

const WALK = 0.32; // m/s（子犬の大きさのとき）
const RUN = 0.95;
const TURN = 4.0; // rad/s

export function createBrain(mood: Mood = "normal", size = 1): BrainState {
  const sleeping = mood === "sleeping";
  return {
    pos: sleeping ? { ...ROOM.bed } : { x: 0, z: 0.1 },
    yaw: sleeping ? 0.6 : 0,
    clip: sleeping ? "sleep" : "idle",
    queue: [],
    nextWhim: 1.5,
    mood,
    t: 0,
    size,
  };
}

export const setSize = (b: BrainState, size: number): BrainState => (b.size === size ? b : { ...b, size });

const rest = (clip: Clip, secs: number, face?: Vec): Task => ({ kind: "rest", clip, secs, face });
const go = (to: Vec, run = false, then: Task[] = []): Task => ({ kind: "go", to, run, then });
const event = (name: BrainEvent): Task => ({ kind: "event", name });
const TRICK_TASKS: Record<Trick, Task[]> = {
  sit: [rest("sit", 2.4, { x: 0, z: 5 }), rest("wag", 1.2, { x: 0, z: 5 })],
  down: [rest("lie", 2.8, { x: 0, z: 5 }), rest("wag", 1.0, { x: 0, z: 5 })],
  paw: [rest("paw", 1.6, { x: 0, z: 5 }), rest("sit", 0.8, { x: 0, z: 5 }), rest("wag", 1.0, { x: 0, z: 5 })],
  wait: [rest("sit", 4.0, { x: 0, z: 5 }), rest("wag", 1.4, { x: 0, z: 5 })],
  spin: [{ kind: "spin", left: Math.PI * 2 }, rest("wag", 1.4, { x: 0, z: 5 })],
  tilt: [rest("sit", 1.8, { x: 0, z: 5 }), rest("idle", 0.8, { x: 0, z: 5 })],
};
const CAMERA: Vec = { x: 0, z: 5 };

/** 体の半分ほど（鼻先からおしりまで 0.42m × 大きさ の半分）を壁から離す */
export const clampToRoom = (p: Vec, size = 1): Vec => {
  const m = Math.max(0, 0.21 * size - 0.12);
  return {
    x: Math.min(ROOM.maxX - m, Math.max(ROOM.minX + m, p.x)),
    z: Math.min(ROOM.maxZ, Math.max(ROOM.minZ + m, p.z)),
  };
};

/** 物の中に入っていたら外へ押し出す（行き先がその物の中なら、そのまま） */
export function pushOut(p: Vec, size: number, to?: Vec): Vec {
  let q = p;
  for (const o of ROOM.obstacles) {
    if (to && dist(to, o) < o.r) continue;
    const r = o.r + 0.1 * size;
    const d = dist(q, o);
    if (d < r) {
      const k = d > 1e-6 ? r / d : 1;
      q = d > 1e-6 ? { x: o.x + (q.x - o.x) * k, z: o.z + (q.z - o.z) * k } : { x: o.x, z: o.z + r };
    }
  }
  return q;
}

/** まっすぐ行くと物にぶつかるなら、物の横をまわる中継点を返す */
function detour(from: Vec, to: Vec, size: number): Vec {
  for (const o of ROOM.obstacles) {
    if (dist(to, o) < o.r + 0.05) continue;
    const r = o.r + 0.14 * size;
    const dx = to.x - from.x;
    const dz = to.z - from.z;
    const len = Math.hypot(dx, dz);
    if (len < 1e-6) continue;
    const t = ((o.x - from.x) * dx + (o.z - from.z) * dz) / (len * len);
    if (t <= 0 || t >= 1) continue;
    const cx = from.x + dx * t;
    const cz = from.z + dz * t;
    const off = Math.hypot(cx - o.x, cz - o.z);
    if (off >= r) continue;
    // 物の中心から見て、進路がずれている側へよける
    let nx = cx - o.x;
    let nz = cz - o.z;
    if (off < 1e-6) {
      nx = -dz / len;
      nz = dx / len;
    } else {
      nx /= off;
      nz /= off;
    }
    return { x: o.x + nx * (r + 0.05), z: o.z + nz * (r + 0.05) };
  }
  return to;
}

/** お世話や呼びかけを受けて、やることを差し替える */
export function command(b: BrainState, c: Command): BrainState {
  const asleep = b.clip === "sleep";
  let queue: Task[];
  switch (c.type) {
    case "call":
      queue = [go(pushOut(clampToRoom(c.at, b.size), b.size), dist(b.pos, c.at) > 0.8), rest("sit", 2.5, CAMERA), rest("wag", 1.5, CAMERA)];
      break;
    case "pet":
      // 眠っていたら起きる。起きていたら顔を上げてしっぽを振る
      queue = asleep ? [rest("idle", 1.2, CAMERA), rest("wag", 2.5, CAMERA)] : [rest("wag", 2.8, CAMERA)];
      break;
    case "feed":
      queue = [go(near(ROOM.bowl, b.pos, 0.05 + 0.21 * b.size), true), rest("eat", 4.5, ROOM.bowl), event("ateFood"), rest("wag", 1.5, CAMERA)];
      break;
    case "treat":
      queue = [go(ROOM.front, true), rest("sit", 1.2, CAMERA), rest("eat", 1.2, CAMERA), rest("wag", 2, CAMERA)];
      break;
    case "play": {
      const ball = clampToRoom(c.ball, b.size);
      queue = [rest("bow", 0.9, CAMERA), go(ball, true), event("pickBall"), go(ROOM.front, true), event("dropBall"), rest("wag", 2.2, CAMERA)];
      break;
    }
    case "walk":
      // 部屋の中をうれしそうに一周してから戻ってくる（外の散歩は写真と日記で表現）
      queue = [
        go({ x: 1.1, z: -0.6 }, true),
        go({ x: -0.3, z: -0.95 }, true),
        go(ROOM.door, true),
        rest("wag", 1.2, CAMERA),
        event("lapDone"),
        go(ROOM.front, false),
        rest("sit", 2, CAMERA),
      ];
      break;
    case "bath":
      queue = [go(ROOM.front, false), event("bubbles"), rest("idle", 2.2, CAMERA), rest("shake", 1.4, CAMERA), rest("wag", 1.2, CAMERA)];
      break;
    case "sleep":
      queue = [go(ROOM.bed, false), rest("lie", 1.5, { x: 0, z: 1 }), rest("sleep", 1e9, { x: 0, z: 1 })];
      break;
    case "trick":
      // 手前（飼い主の前）に来てから芸をする
      queue = [...(dist(b.pos, ROOM.front) > 0.5 ? [go(ROOM.front, dist(b.pos, ROOM.front) > 1)] : []), ...TRICK_TASKS[c.trick].map((t) => ({ ...t }))];
      if (asleep) queue = [rest("idle", 1.2, CAMERA), ...queue];
      break;
    case "wake":
      queue = asleep ? [rest("idle", 1.5, CAMERA)] : b.queue;
      break;
  }
  return { ...b, queue, nextWhim: b.t + 8 };
}

/** 気分を伝える（眠い・さみしい・ごきげん で気まぐれ行動が変わる） */
export function setMood(b: BrainState, mood: Mood): BrainState {
  if (mood === b.mood) return b;
  const next = { ...b, mood };
  if (mood === "sleeping") return command(next, { type: "sleep" });
  if (b.mood === "sleeping") return command(next, { type: "wake" });
  return next;
}

/** 1フレーム進める。dt は秒。起きた出来事も返す */
export function step(b: BrainState, dt: number, rand: () => number = Math.random): { b: BrainState; events: BrainEvent[] } {
  const t = b.t + Math.min(dt, 0.1);
  let s: BrainState = { ...b, t };
  const events: BrainEvent[] = [];

  // 何もすることがなければ、気まぐれに動く
  if (!s.queue.length && t >= s.nextWhim) s = whim(s, rand);

  const task = s.queue[0];
  if (!task) return { b: s, events };

  if (task.kind === "event") {
    events.push(task.name);
    return { b: { ...s, queue: s.queue.slice(1) }, events };
  }

  if (task.kind === "spin") {
    const turn = Math.min(task.left, 5.5 * dt);
    const left = task.left - turn;
    const queue = left <= 0 ? s.queue.slice(1) : [{ ...task, left }, ...s.queue.slice(1)];
    return { b: { ...s, yaw: wrap(s.yaw + turn), clip: "walk", queue }, events };
  }

  if (task.kind === "rest") {
    // 始まったときから数える
    if (task.until == null) {
      const started = { ...task, until: t + task.secs };
      s = { ...s, queue: [started, ...s.queue.slice(1)] };
      return step({ ...s, t: b.t }, dt, rand);
    }
    const face = task.face;
    const yaw = face ? turnToward(s.yaw, angleTo(s.pos, face), TURN * dt) : s.yaw;
    const queue = t >= task.until ? s.queue.slice(1) : s.queue;
    return { b: { ...s, yaw, clip: task.clip, queue }, events };
  }

  // go：目的地の方を向いて進む（物はよける）。向きが大きくずれている間は、その場で向きを変える
  const aim = detour(s.pos, task.to, s.size);
  const want = angleTo(s.pos, aim);
  const yaw = turnToward(s.yaw, want, TURN * dt * (task.run ? 1.5 : 1));
  const d = dist(s.pos, task.to);
  const arrive = task.run ? 0.06 : 0.04;
  if (d <= arrive) {
    // 着いた。後に続く予定があれば差し込む
    const queue = [...task.then, ...s.queue.slice(1)];
    return { b: { ...s, yaw, queue, clip: task.run ? "run" : "walk" }, events };
  }
  const misaligned = Math.abs(wrap(want - yaw)) > 1.2;
  // 大きくなると歩幅が広がって速くなる
  const speed = (task.run ? RUN : WALK) * Math.sqrt(s.size) * (misaligned ? 0.25 : 1);
  const moveBy = Math.min(d, speed * dt);
  const moved = { x: s.pos.x + Math.sin(yaw) * moveBy, z: s.pos.z + Math.cos(yaw) * moveBy };
  const pos = pushOut(clampToRoom(moved, s.size), s.size, task.to);
  return { b: { ...s, pos, yaw, clip: task.run ? "run" : "walk" }, events };
}

/** 何も頼まれていないときの、その子らしい気まぐれ */
function whim(s: BrainState, rand: () => number): BrainState {
  const r = rand();
  const wanderTo = (): Vec => pushOut(clampToRoom({ x: (rand() * 2 - 1) * 1.3, z: rand() * 1.7 - 1.0 }, s.size), s.size);
  let queue: Task[];
  switch (s.mood) {
    case "sleeping":
      queue = s.clip === "sleep" ? [] : [go(ROOM.bed), rest("sleep", 1e9, { x: 0, z: 1 })];
      break;
    case "sleepy":
      queue = r < 0.6 ? [rest("lie", 6 + rand() * 6, CAMERA)] : r < 0.85 ? [rest("sleep", 8)] : [go(wanderTo()), rest("lie", 5)];
      break;
    case "sad":
      // 玄関のそばで、伏せて待っている
      queue = r < 0.6 ? [go(ROOM.door), rest("lie", 8 + rand() * 6, CAMERA)] : [rest("sit", 4, CAMERA)];
      break;
    default: {
      const happy = s.mood === "happy";
      if (r < 0.45) queue = [go(wanderTo(), happy && rand() < 0.3), rest("idle", 2 + rand() * 3)];
      else if (r < 0.6) queue = [rest("sit", 3 + rand() * 4, CAMERA)];
      else if (r < 0.72) queue = [rest("lie", 5 + rand() * 5, CAMERA)];
      else if (r < 0.85) queue = [rest(happy ? "wag" : "idle", 2.5, CAMERA)];
      else queue = [go(wanderTo()), rest("eat", 1.8)]; // 床のにおいをかぐ
    }
  }
  return { ...s, queue, nextWhim: s.t + 3 + rand() * 5 };
}

export const dist = (a: Vec, b: Vec) => Math.hypot(a.x - b.x, a.z - b.z);
const angleTo = (from: Vec, to: Vec) => Math.atan2(to.x - from.x, to.z - from.z);
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
function turnToward(cur: number, want: number, maxStep: number) {
  const d = wrap(want - cur);
  return Math.abs(d) <= maxStep ? want : wrap(cur + Math.sign(d) * maxStep);
}
/** 目標の手前（今いる側）で止まる位置 */
function near(target: Vec, from: Vec, gap: number): Vec {
  const d = dist(from, target) || 1;
  return { x: target.x + ((from.x - target.x) / d) * gap, z: target.z + ((from.z - target.z) / d) * gap };
}
