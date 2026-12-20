/**
 * 動きの「生きている感じ」を足す、計算だけの部品（three.js に頼らないので、テストで確かめられる）。
 * DogWorld が毎コマ、アニメーションの上に小さく足す。
 *
 * - breath: 呼吸（胸が小さく上下する）。走ったあとは速く大きく（ハアハア）
 * - sway: 止まっているときの小さなゆれ（重心の移動、頭の小さな動き）。いくつかの波を重ねて、くり返しに見えないように
 * - lookPitch: カメラ（飼い主）の方へ顔を上げる角度
 * - Ears: 耳のピクッとした動き（ときどき片方ずつ）
 */

const TAU = Math.PI * 2;

export type Exert = { level: number };

/** 走っている間は息が上がり、止まると数秒でおさまる（0〜1） */
export function exert(level: number, running: boolean, dt: number) {
  const next = running ? level + dt / 2.5 : level - dt / 6;
  return Math.min(1, Math.max(0, next));
}

/** 呼吸。胸を前後に傾ける角度（ラジアン）。level は exert の値 */
export function breath(t: number, level: number) {
  const hz = 0.32 + 1.9 * level; // ふだんは 3 秒に 1 回、息が上がると 1 秒に 2 回ほど
  const amp = 0.012 + 0.028 * level;
  return amp * Math.sin(TAU * hz * t);
}

/** 止まっているときの小さなゆれ（ラジアン）。seed で犬ごとに少しずつ違う */
export function sway(t: number, seed = 0) {
  const w = (a: number, hz: number, ph: number) => a * Math.sin(TAU * hz * t + ph + seed * 1.7);
  return {
    // 重心を左右に移す（腰と胸を逆向きに少しだけ）
    roll: w(0.018, 0.11, 0) + w(0.008, 0.29, 1.3),
    // 頭の小さな動き（見回すほどではない）
    yaw: w(0.035, 0.07, 2.1) + w(0.015, 0.23, 0.4),
    pitch: w(0.02, 0.09, 4.0) + w(0.01, 0.31, 2.6),
  };
}

/**
 * 顔を上げる角度（ラジアン、＋で鼻先が上）。頭の高さと、カメラまでの高さ・水平の距離から。
 * 上を見すぎると首が折れて見えるので max で止める
 */
export function lookPitch(headY: number, camY: number, horiz: number, max = 0.45) {
  if (!(horiz > 1e-3)) return 0;
  const a = Math.atan2(camY - headY, horiz);
  return Math.min(max, Math.max(-0.15, a));
}

export type Ears = { side: 0 | 1; start: number; next: number };

export const newEars = (t = 0): Ears => ({ side: 0, start: -10, next: t + 2 });

/** 次のピクッの予定を進める。rand は 0〜1 */
export function stepEars(e: Ears, t: number, rand: () => number): Ears {
  if (t < e.next) return e;
  return { side: rand() < 0.5 ? 0 : 1, start: t, next: t + 2.5 + rand() * 5 };
}

/** 左右の耳の角度（ラジアン、＋で後ろへ倒れる）。ピクッは 0.25 秒ほどで、すっと戻る */
export function earAngles(e: Ears, t: number, amp = 0.35): [number, number] {
  const u = (t - e.start) / 0.28;
  const k = u < 0 || u > 1 ? 0 : Math.sin(Math.PI * Math.min(1, u * 2.5)) * (u < 0.4 ? 1 : 1 - (u - 0.4) / 0.6);
  const a = amp * Math.max(0, k);
  return e.side === 0 ? [a, a * 0.15] : [a * 0.15, a];
}

/** 動きを切り替えるとき、歩く⇔走るは足の運びの位置（0〜1）を引きつぐ。ほかは最初から */
export function carryPhase(prev: string | null, next: string, phase: number) {
  const gait = (c: string | null) => c === "walk" || c === "run" || c === "turn";
  return gait(prev) && gait(next) ? phase - Math.floor(phase) : 0;
}
