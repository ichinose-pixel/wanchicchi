/**
 * 3Dの犬のふるまい（どこへ歩くか、いつ座るか、お世話にどう反応するか）。
 * 描画から切り離した純粋なロジック。毎フレーム step() を呼ぶと、位置・向き・再生する動きが決まる。
 */
import type { Mood, Stage } from "../lib/types";

export type Personality = "amaenbo" | "yancha" | "ottori" | "orikou";

/** GLB に入っている動きの名前（scripts/dog3d/rig.py と同じ） */
export type Clip = "idle" | "walk" | "trot" | "run" | "turn" | "sit" | "lie" | "sleep" | "eat" | "wag" | "shake" | "paw" | "bow";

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
  /** スリッパの最初の置き場所（玄関マットの上） */
  slipper: { x: -1.2, z: 0.82 },
  /** よけて通る物（中心と半径）。ベッドは寝に行くときだけ入る。body：鼻先やおしりも入らないように、体の半分ぶん離す */
  obstacles: [
    { x: 1.05, z: 0.35, r: 0.13 }, // ごはん皿
    { x: -1.05, z: -0.6, r: 0.47, body: true }, // ベッド（ふちの外側まで）
    { x: 1.75, z: -1.1, r: 0.22 }, // 観葉植物
    { x: -1.75, z: -1.15, r: 0.3 }, // 小さな棚
  ],
};

export type Command =
  | { type: "call"; at: Vec }
  | { type: "pet" }
  | { type: "feed" }
  /** snack：ショップのおやつの id（なければ、いつものほねのクッキー） */
  | { type: "treat"; snack?: string }
  | { type: "play"; ball: Vec }
  | { type: "walk" }
  | { type: "bath" }
  /** now: 歩いて行かずに、もうベッドで眠っている（成長の演出） */
  | { type: "sleep"; now?: boolean }
  | { type: "wake" }
  /** 起きて、のびーっ（成長の演出） */
  | { type: "stretch" }
  | { type: "trick"; trick: Trick };

/** いまやっていること */
type Task =
  | { kind: "rest"; clip: Clip; secs: number; until?: number; face?: Vec; turning?: boolean }
  | { kind: "go"; to: Vec; run: Pace; then: Task[] }
  | { kind: "event"; name: BrainEvent; then?: never }
  /** その場でくるっと一回転 */
  | { kind: "spin"; left: number }
  /** よろける・首をかしげる（描画側が体や頭をかたむける） */
  | { kind: "fx"; fx: "wobble" | "tilt"; secs: number };

/** 描画側に知らせる出来事（ボールをくわえる、ごはんを食べ終える など） */
export type BrainEvent = "pickBall" | "dropBall" | "ateFood" | "ateTreat" | "bubbles" | "bathDone" | "lapDone" | "pickSlipper" | "dropSlipper" | "ignoredCall" | "showOff" | "sniffFind";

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
  /** 成長の段階（0 あかちゃん〜3 おとな）。気まぐれ行動の選び方が変わる */
  stage: Stage;
  /** おとなの性格 */
  personality: Personality | null;
  /** 覚えている芸（おとなは自分から見せる） */
  known: Trick[];
  /** よろける・首をかしげるのが終わる時刻（秒） */
  fx: { wobble: number; tilt: number };
  /** スリッパの場所と、くわえているかどうか */
  slipper: Vec;
  carrying: boolean;
  /** 家の外（おでかけ先）にいる。ベッド・玄関・スリッパの行動をしない */
  outside: boolean;
};

export type Traits = { stage: Stage; personality: Personality | null; known: Trick[]; outside?: boolean };

const WALK = 0.32; // m/s（子犬の大きさのとき）
const RUN = 0.95;
const TROT = 0.6; // 小走り（歩きのおよそ 2 倍）
const TURN = 3.2; // rad/s（歩きながら向きを変える）
/** その場で向きを変えるときの速さ。速いと、すわったままターンテーブルのように回って人形っぽく見えた */
const TURN_STEP = 2.2;
/** これより大きくずれていたら、足ぶみして向き直る（小さいずれは首だけで見る：DogWorld） */
const TURN_START = 0.55;
const TURN_DONE = 0.12;

export function createBrain(mood: Mood = "normal", size = 1, traits: Partial<Traits> = {}): BrainState {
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
    stage: traits.stage ?? 1,
    personality: traits.personality ?? null,
    known: traits.known ?? [],
    fx: { wobble: 0, tilt: 0 },
    slipper: { ...ROOM.slipper },
    carrying: false,
    outside: traits.outside ?? false,
  };
}

export const setSize = (b: BrainState, size: number): BrainState => (b.size === size ? b : { ...b, size });
export const setTraits = (b: BrainState, t: Traits): BrainState => ({ ...b, ...t, outside: t.outside ?? false });

/** 段階ごとの歩く速さ（あかちゃんはよちよち） */
const PACE = [0.7, 1, 1.12, 1];

const rest = (clip: Clip, secs: number, face?: Vec): Task => ({ kind: "rest", clip, secs, face });
/** 歩く（false）・小走り（"trot"：対角の足がそろう速歩）・走る（true） */
type Pace = boolean | "trot";
const go = (to: Vec, run: Pace = false, then: Task[] = []): Task => ({ kind: "go", to, run, then });
const paceClip = (p: Pace): Clip => (p === true ? "run" : p === "trot" ? "trot" : "walk");
/** 呼ばれた所までの距離で足どりを決める：近ければ歩き、少し遠ければ小走り、遠ければ走る */
const paceFor = (d: number): Pace => (d > 1.6 ? true : d > 0.6 ? "trot" : false);
const event = (name: BrainEvent): Task => ({ kind: "event", name });
const fx = (f: "wobble" | "tilt", secs: number): Task => ({ kind: "fx", fx: f, secs });
const TRICK_TASKS: Record<Trick, Task[]> = {
  sit: [rest("sit", 2.4, { x: 0, z: 5 }), rest("wag", 1.2, { x: 0, z: 5 })],
  down: [rest("lie", 2.8, { x: 0, z: 5 }), rest("wag", 1.0, { x: 0, z: 5 })],
  paw: [rest("paw", 1.6, { x: 0, z: 5 }), rest("sit", 0.8, { x: 0, z: 5 }), rest("wag", 1.0, { x: 0, z: 5 })],
  wait: [rest("sit", 4.0, { x: 0, z: 5 }), rest("wag", 1.4, { x: 0, z: 5 })],
  spin: [{ kind: "spin", left: Math.PI * 2 }, rest("wag", 1.4, { x: 0, z: 5 })],
  tilt: [fx("tilt", 1.6), rest("sit", 1.8, { x: 0, z: 5 }), rest("idle", 0.8, { x: 0, z: 5 })],
};
const CAMERA: Vec = { x: 0, z: 5 };
/** ベッドに入るときは、部屋の側（ふちの外）まで来てから入る（壁の側からふちを突き抜けない） */
export const BED_DOOR: Vec = (() => {
  const dx = 0 - ROOM.bed.x;
  const dz = 0.1 - ROOM.bed.z;
  const d = Math.hypot(dx, dz);
  return { x: ROOM.bed.x + (dx / d) * 0.78, z: ROOM.bed.z + (dz / d) * 0.78 };
})();
const toBed = (): Task[] => [go(BED_DOOR), go(ROOM.bed)];
/** 物から離す距離（中心から） */
const padOf = (o: { r: number; body?: boolean }, size: number) => o.r + (o.body ? 0.22 * size + 0.02 : 0.1 * size);

/** 体の半分ほど（鼻先からおしりまで 0.42m × 大きさ の半分）を壁から離す */
export const clampToRoom = (p: Vec, size = 1): Vec => {
  const m = Math.max(0, 0.21 * size - 0.12);
  return {
    x: Math.min(ROOM.maxX - m, Math.max(ROOM.minX + m, p.x)),
    z: Math.min(ROOM.maxZ, Math.max(ROOM.minZ + m, p.z)),
  };
};

/**
 * 物の中に入っていたら外へ押し出す（行き先がその物の中なら、そのまま）。
 * from（ひとつ前の位置）がもう物の中なら、外へ向かう動きだけ許す（ベッドから出るときに、ぱっと外へ飛ばない）
 */
export function pushOut(p: Vec, size: number, to?: Vec, from?: Vec): Vec {
  let q = p;
  for (const o of ROOM.obstacles) {
    if (to && dist(to, o) < o.r) continue;
    const r = padOf(o, size);
    const d = dist(q, o);
    if (d >= r) continue;
    if (from && dist(from, o) < r) {
      // もう中にいる：外へ向かうならそのまま、中へ入っていくなら今の距離で止める
      const d0 = dist(from, o);
      if (d >= d0 - 1e-9) continue;
      const k = d > 1e-6 ? d0 / d : 1;
      q = d > 1e-6 ? { x: o.x + (q.x - o.x) * k, z: o.z + (q.z - o.z) * k } : from;
      continue;
    }
    const k = d > 1e-6 ? r / d : 1;
    q = d > 1e-6 ? { x: o.x + (q.x - o.x) * k, z: o.z + (q.z - o.z) * k } : { x: o.x, z: o.z + r };
  }
  return q;
}

/** 物の中でも部屋の外でもない、p にいちばん近い行き先（物と壁にはさまれた所なら、物のまわりを回って探す） */
export function freeSpot(p: Vec, size: number): Vec {
  const inside = (q: Vec) => ROOM.obstacles.some((o) => dist(q, o) < padOf(o, size) - 1e-6);
  const room = (q: Vec) => {
    const c = clampToRoom(q, size);
    return Math.abs(c.x - q.x) < 1e-6 && Math.abs(c.z - q.z) < 1e-6;
  };
  const first = clampToRoom(pushOut(clampToRoom(p, size), size), size);
  if (!inside(first)) return first;
  for (const o of ROOM.obstacles) {
    const r = padOf(o, size) + 0.01;
    if (dist(first, o) >= r) continue;
    const a0 = Math.atan2(p.x - o.x, p.z - o.z);
    for (let i = 1; i <= 32; i++) {
      for (const sgn of [1, -1]) {
        const a = a0 + sgn * i * 0.1;
        const q = { x: o.x + Math.sin(a) * r, z: o.z + Math.cos(a) * r };
        if (room(q) && !inside(q)) return q;
      }
    }
  }
  return first;
}

/** まっすぐ行くと物にぶつかるなら、物の横をまわる中継点を返す */
function detour(from: Vec, to: Vec, size: number): Vec {
  for (const o of ROOM.obstacles) {
    if (dist(to, o) < o.r + 0.05) continue;
    // もう中にいる物（ベッドから出るところ）はよけない
    if (dist(from, o) < padOf(o, size)) continue;
    const r = padOf(o, size) + 0.04 * size;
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
export function command(b: BrainState, c: Command, rand: () => number = Math.random): BrainState {
  const asleep = b.clip === "sleep";
  let queue: Task[];
  switch (c.type) {
    case "call":
      // やんちゃ期は、呼んでもたまに知らんぷりして走っていく
      if (b.stage === 2 && !asleep && rand() < 0.3) {
        const away = freeSpot({ x: -Math.sign(c.at.x || 1) * (0.6 + rand() * 0.6), z: -0.6 - rand() * 0.4 }, b.size);
        queue = [event("ignoredCall"), rest("bow", 0.8, c.at), go(away, true), rest("wag", 1.6, CAMERA)];
        break;
      }
      queue = [go(freeSpot(c.at, b.size), paceFor(dist(b.pos, c.at))), rest("sit", 2.5, CAMERA), rest("wag", 1.5, CAMERA)];
      if (b.stage === 0) queue.splice(1, 0, fx("wobble", 0.7));
      break;
    case "pet":
      // 眠っていたら起きる。起きていたら顔を上げてしっぽを振る
      queue = asleep ? [rest("idle", 1.2, CAMERA), rest("wag", 2.5, CAMERA)] : [rest("wag", 2.8, CAMERA)];
      break;
    case "feed":
      queue = [go(near(ROOM.bowl, b.pos, 0.05 + 0.21 * b.size), true), rest("eat", 4.5, ROOM.bowl), event("ateFood"), rest("wag", 1.5, CAMERA)];
      break;
    case "treat":
      queue = [go(ROOM.front, "trot"), rest("sit", 1.2, CAMERA), rest("eat", 1.2, CAMERA), event("ateTreat"), rest("wag", 2, CAMERA)];
      break;
    case "play": {
      const ball = freeSpot(c.ball, b.size);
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
      queue = [go(ROOM.front, false), event("bubbles"), rest("idle", 2.2, CAMERA), rest("shake", 1.4, CAMERA), event("bathDone"), rest("wag", 1.2, CAMERA)];
      break;
    case "sleep":
      if (c.now) return { ...b, pos: { ...ROOM.bed }, yaw: 0.6, clip: "sleep", queue: [rest("sleep", 1e9)], nextWhim: b.t + 8, carrying: false };
      queue = [...toBed(), rest("lie", 1.5, { x: 0, z: 1 }), rest("sleep", 1e9, { x: 0, z: 1 })];
      break;
    case "stretch":
      // 起きて、顔を上げて、のびーっ、ぶるぶる
      queue = [rest("lie", 0.8, CAMERA), rest("idle", 0.6, CAMERA), rest("bow", 2.0, CAMERA), rest("shake", 1.2, CAMERA), rest("wag", 2.0, CAMERA)];
      break;
    case "trick":
      // 手前（飼い主の前）に来てから芸をする
      queue = [...(dist(b.pos, ROOM.front) > 0.5 ? [go(ROOM.front, dist(b.pos, ROOM.front) > 1 ? "trot" : false)] : []), ...TRICK_TASKS[c.trick].map((t) => ({ ...t }))];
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
    let next: BrainState = { ...s, queue: s.queue.slice(1) };
    if (task.name === "pickSlipper") next = { ...next, carrying: true };
    if (task.name === "dropSlipper") next = { ...next, carrying: false, slipper: clampToRoom({ x: s.pos.x + Math.sin(s.yaw) * 0.18 * s.size, z: s.pos.z + Math.cos(s.yaw) * 0.18 * s.size }) };
    return { b: next, events };
  }

  if (task.kind === "fx") {
    const f = { ...s.fx, [task.fx]: t + task.secs };
    return { b: { ...s, fx: f, queue: s.queue.slice(1) }, events };
  }

  if (task.kind === "spin") {
    const turn = Math.min(task.left, 4.2 * dt);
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
    // 向きが大きくずれていたら、すわったまま回らずに、足ぶみして向き直る（その間は時間を数えない）
    const face = task.face;
    const off = face ? Math.abs(wrap(angleTo(s.pos, face) - s.yaw)) : 0;
    const turning = !!face && (off > TURN_START || (!!task.turning && off > TURN_DONE));
    if (turning) {
      const yaw = turnToward(s.yaw, angleTo(s.pos, face!), TURN_STEP * dt);
      const started = { ...task, turning: true, until: (task.until ?? t) + dt };
      // 足ぶみで向き直る（"turn" は歩く動きの歩幅を小さくしたもの。DogWorld が作る）
      return { b: { ...s, yaw, clip: "turn", queue: [started, ...s.queue.slice(1)] }, events };
    }
    const queue = t >= task.until ? s.queue.slice(1) : task.turning ? [{ ...task, turning: false }, ...s.queue.slice(1)] : s.queue;
    return { b: { ...s, clip: task.clip, queue }, events };
  }

  // go：目的地の方を向いて進む（物はよける）。向きが大きくずれている間は、その場で向きを変える
  // 大きくなると壁ぎわ（玄関など）まで行けないので、行ける所までを目的地にする
  const goal = clampToRoom(task.to, s.size);
  const aim = detour(s.pos, goal, s.size);
  const want = angleTo(s.pos, aim);
  const yaw = turnToward(s.yaw, want, TURN * dt * (task.run === true ? 1.5 : task.run ? 1.25 : 1));
  const d = dist(s.pos, goal);
  const arrive = task.run === true ? 0.06 : task.run ? 0.05 : 0.04;
  if (d <= arrive) {
    // 着いた。後に続く予定があれば差し込む
    const queue = [...task.then, ...s.queue.slice(1)];
    return { b: { ...s, yaw, queue, clip: paceClip(task.run) }, events };
  }
  const misaligned = Math.abs(wrap(want - yaw)) > 1.2;
  // 大きくなると歩幅が広がって速くなる
  const speed = (task.run === true ? RUN : task.run ? TROT : WALK) * Math.sqrt(s.size) * PACE[s.stage] * (misaligned ? 0.25 : 1);
  const moveBy = Math.min(d, speed * dt);
  const moved = { x: s.pos.x + Math.sin(yaw) * moveBy, z: s.pos.z + Math.cos(yaw) * moveBy };
  const pos = pushOut(clampToRoom(moved, s.size), s.size, task.to, s.pos);
  return { b: { ...s, pos, yaw, clip: paceClip(task.run) }, events };
}

/** 何も頼まれていないときの、その子らしい気まぐれ（段階と性格で選び方が変わる） */
function whim(s: BrainState, rand: () => number): BrainState {
  const r = rand();
  const wanderTo = (): Vec => freeSpot({ x: (rand() * 2 - 1) * 1.3, z: rand() * 1.7 - 1.0 }, s.size);
  let queue: Task[];
  if (s.outside) {
    // おでかけ先では、眠ったり玄関で待ったりしない
    return { ...s, queue: pickWeighted(outsideChoices(s, rand, wanderTo), rand), nextWhim: s.t + 2 + rand() * 4 };
  }
  switch (s.mood) {
    case "sleeping":
      queue = s.clip === "sleep" ? [] : [...toBed(), rest("sleep", 1e9, { x: 0, z: 1 })];
      break;
    case "sleepy":
      queue = r < 0.6 ? [rest("lie", 6 + rand() * 6, CAMERA)] : r < 0.85 ? [rest("sleep", 8)] : [go(wanderTo()), rest("lie", 5)];
      break;
    case "sad":
      // 玄関のそばで、伏せて待っている
      queue = r < 0.6 ? [go(ROOM.door), rest("lie", 8 + rand() * 6, CAMERA)] : [rest("sit", 4, CAMERA)];
      break;
    default:
      queue = pickWeighted(choices(s, rand, wanderTo), rand);
  }
  return { ...s, queue, nextWhim: s.t + 3 + rand() * 5 };
}

type Choice = [weight: number, make: () => Task[]];

function choices(s: BrainState, rand: () => number, wanderTo: () => Vec): Choice[] {
  const happy = s.mood === "happy";
  const st = s.stage;
  const p = s.personality;
  const k = (id: Personality, x: number) => (p === id ? x : 1);
  const list: Choice[] = [
    [0.45, () => [go(wanderTo(), happy && rand() < 0.3 ? "trot" : false), rest("idle", 2 + rand() * 3)]],
    [0.15 * k("orikou", 1.5), () => [rest("sit", 3 + rand() * 4, CAMERA)]],
    [0.12 * k("ottori", 2), () => [rest("lie", 5 + rand() * 5, CAMERA)]],
    [0.13 * k("amaenbo", 1.5), () => [rest(happy ? "wag" : "idle", 2.5, CAMERA)]],
    [0.15, () => [go(wanderTo()), rest("eat", 1.8)]], // 床のにおいをかぐ
  ];
  if (st === 0) {
    // あかちゃん：よく寝る、よろける、首をかしげる
    list.push([0.35, () => [...toBed(), rest("lie", 1.5), rest("sleep", 8 + rand() * 8)]]);
    list.push([0.2, () => [go(wanderTo()), fx("wobble", 0.8), rest("sit", 1.5, CAMERA)]]);
    list.push([0.15, () => [fx("tilt", 1.4), rest("sit", 1.8, CAMERA)]]);
  }
  if (st === 1) list.push([0.1, () => [fx("tilt", 1.2), rest("sit", 1.6, CAMERA)]]);
  if (st === 2 || p === "yancha") {
    // やんちゃ期：走り回る、スリッパをくわえて逃げる
    const zoom = () => [go(wanderTo(), true), go(wanderTo(), true), go(wanderTo(), true), rest("bow", 0.9, CAMERA), rest("wag", 1.2, CAMERA)];
    list.push([st === 2 ? 0.28 : 0.15 * k("yancha", 2), zoom]);
    if (!s.carrying)
      list.push([
        st === 2 ? 0.16 : 0.06,
        () => [go(s.slipper, false), rest("eat", 0.6), event("pickSlipper"), rest("bow", 0.6, CAMERA), go(wanderTo(), true), go(wanderTo(), true), event("dropSlipper"), rest("wag", 1.4, CAMERA)],
      ]);
  }
  if (st === 3) {
    // おとな：足もとでふせる、玄関で待つ、覚えた芸を自分から見せる
    list.push([0.25 * k("amaenbo", 2.2), () => [go(ROOM.front), rest("lie", 10 + rand() * 6, CAMERA)]]);
    list.push([0.12 * k("ottori", 1.5), () => [go(ROOM.door), rest("sit", 6 + rand() * 4, CAMERA)]]);
    const known = s.known.filter((t) => t !== "tilt");
    if (known.length) {
      list.push([
        0.12 * k("orikou", 3),
        () => [go(ROOM.front), event("showOff"), ...TRICK_TASKS[known[Math.floor(rand() * known.length)]].map((t) => ({ ...t }))],
      ]);
    }
  }
  return list;
}

/** おでかけ先の気まぐれ：においをかぐ（ときどき何か見つける）、走りまわる、ふり返る */
function outsideChoices(s: BrainState, rand: () => number, wanderTo: () => Vec): Choice[] {
  const st = s.stage;
  const zoom = () => [go(wanderTo(), true), go(wanderTo(), true), rest("bow", 0.8, CAMERA), rest("wag", 1.2, CAMERA)];
  const list: Choice[] = [
    [0.5, () => [go(wanderTo()), rest("eat", 2.2), ...(rand() < 0.6 ? [event("sniffFind"), rest("wag", 1.4, CAMERA)] : [rest("idle", 1)])]],
    [0.3, () => [go(wanderTo(), rand() < 0.3 ? "trot" : false), rest("idle", 1.5 + rand() * 2)]],
    [st >= 2 ? 0.35 : 0.15, zoom],
    [0.12, () => [rest("sit", 2.5, CAMERA), rest("wag", 1.2, CAMERA)]],
  ];
  if (st <= 1) list.push([0.12, () => [fx("tilt", 1.2), rest("sit", 1.4, CAMERA)]]);
  return list;
}

function pickWeighted(list: Choice[], rand: () => number): Task[] {
  const total = list.reduce((a, c) => a + c[0], 0);
  let r = rand() * total;
  for (const [w, make] of list) {
    r -= w;
    if (r <= 0) return make();
  }
  return list[list.length - 1][1]();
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
