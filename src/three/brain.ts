/**
 * 3Dの犬のふるまい（どこへ歩くか、いつ座るか、お世話にどう反応するか）。
 * 描画から切り離した純粋なロジック。毎フレーム step() を呼ぶと、位置・向き・再生する動きが決まる。
 */
import type { Mood } from "../lib/types";

/** GLB に入っている動きの名前（scripts/dog3d/rig.py と同じ） */
export type Clip = "idle" | "walk" | "run" | "sit" | "lie" | "sleep" | "eat" | "wag" | "shake";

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
  | { type: "wake" };

/** いまやっていること */
type Task =
  | { kind: "rest"; clip: Clip; secs: number; until?: number; face?: Vec }
  | { kind: "go"; to: Vec; run: boolean; then: Task[] }
  | { kind: "event"; name: BrainEvent; then?: never };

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
  /** なでられ中など、外から決めた動きを優先する時間 */
  t: number;
};

const WALK = 0.32; // m/s（子犬の大きさのとき）
const RUN = 0.95;
const TURN = 4.0; // rad/s

export function createBrain(mood: Mood = "normal"): BrainState {
  const sleeping = mood === "sleeping";
  return {
    pos: sleeping ? { ...ROOM.bed } : { x: 0, z: 0.1 },
    yaw: sleeping ? 0.6 : 0,
    clip: sleeping ? "sleep" : "idle",
    queue: [],
    nextWhim: 1.5,
    mood,
    t: 0,
  };
}

const rest = (clip: Clip, secs: number, face?: Vec): Task => ({ kind: "rest", clip, secs, face });
const go = (to: Vec, run = false, then: Task[] = []): Task => ({ kind: "go", to, run, then });
const event = (name: BrainEvent): Task => ({ kind: "event", name });
const CAMERA: Vec = { x: 0, z: 5 };

export const clampToRoom = (p: Vec): Vec => ({
  x: Math.min(ROOM.maxX, Math.max(ROOM.minX, p.x)),
  z: Math.min(ROOM.maxZ, Math.max(ROOM.minZ, p.z)),
});

/** お世話や呼びかけを受けて、やることを差し替える */
export function command(b: BrainState, c: Command): BrainState {
  const asleep = b.clip === "sleep";
  let queue: Task[];
  switch (c.type) {
    case "call":
      queue = [go(clampToRoom(c.at), dist(b.pos, c.at) > 0.8), rest("sit", 2.5, CAMERA), rest("wag", 1.5, CAMERA)];
      break;
    case "pet":
      // 眠っていたら起きる。起きていたら顔を上げてしっぽを振る
      queue = asleep ? [rest("idle", 1.2, CAMERA), rest("wag", 2.5, CAMERA)] : [rest("wag", 2.8, CAMERA)];
      break;
    case "feed":
      queue = [go(near(ROOM.bowl, b.pos, 0.22), true), rest("eat", 4.5, ROOM.bowl), event("ateFood"), rest("wag", 1.5, CAMERA)];
      break;
    case "treat":
      queue = [go(ROOM.front, true), rest("sit", 1.2, CAMERA), rest("eat", 1.2, CAMERA), rest("wag", 2, CAMERA)];
      break;
    case "play": {
      const ball = clampToRoom(c.ball);
      queue = [go(ball, true), event("pickBall"), go(ROOM.front, true), event("dropBall"), rest("wag", 2.2, CAMERA)];
      break;
    }
    case "walk":
      // 部屋の中をうれしそうに一周してから戻ってくる（外の散歩は写真と日記で表現）
      queue = [
        go({ x: 1.1, z: -0.6 }, true),
        go({ x: -1.1, z: -0.7 }, true),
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

  // go：目的地の方を向いて進む。向きが大きくずれている間は、その場で向きを変える
  const want = angleTo(s.pos, task.to);
  const yaw = turnToward(s.yaw, want, TURN * dt * (task.run ? 1.5 : 1));
  const d = dist(s.pos, task.to);
  const arrive = task.run ? 0.06 : 0.04;
  if (d <= arrive) {
    // 着いた。後に続く予定があれば差し込む
    const queue = [...task.then, ...s.queue.slice(1)];
    return { b: { ...s, yaw, queue, clip: task.run ? "run" : "walk" }, events };
  }
  const misaligned = Math.abs(wrap(want - yaw)) > 1.2;
  const speed = (task.run ? RUN : WALK) * (misaligned ? 0.25 : 1);
  const moveBy = Math.min(d, speed * dt);
  const pos = clampToRoom({ x: s.pos.x + Math.sin(yaw) * moveBy, z: s.pos.z + Math.cos(yaw) * moveBy });
  return { b: { ...s, pos, yaw, clip: task.run ? "run" : "walk" }, events };
}

/** 何も頼まれていないときの、その子らしい気まぐれ */
function whim(s: BrainState, rand: () => number): BrainState {
  const r = rand();
  const wanderTo = (): Vec => clampToRoom({ x: (rand() * 2 - 1) * 1.3, z: rand() * 1.7 - 1.0 });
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
