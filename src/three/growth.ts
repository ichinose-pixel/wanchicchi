/**
 * 3Dの犬の成長（大きさと体つき）。モデルの読み込みと切り離して、テストできるようにする。
 *
 * 段階（あかちゃん → 子犬 → やんちゃ期 → おとな）の中では毎日少しずつ育ち、
 * 段階が変わるときにぐっと大きくなる。その「ぐっと」を、眠って起きたら大きくなっている演出で見せる。
 */

/** 段階が始まる日齢（src/lib/game.ts の STAGES と同じ） */
export const STAGE_DAYS = [0, 2, 7, 21] as const;
/** おとなの体が完成する日齢 */
const FULL_DAY = 45;

/** 段階ごとの [はじめ, おわり]。size は子犬のモデル（全長42cm）を 1 とした大きさ、adult は体つきのおとならしさ */
const RANGE: { size: [number, number]; adult: [number, number] }[] = [
  { size: [0.85, 0.93], adult: [0, 0.03] },
  { size: [1.05, 1.2], adult: [0.12, 0.3] },
  { size: [1.33, 1.5], adult: [0.5, 0.8] },
  { size: [1.62, 1.66], adult: [0.95, 1] },
];

export function stageOfDays(days: number) {
  let s = 0;
  STAGE_DAYS.forEach((d, i) => {
    if (days >= d) s = i;
  });
  return s;
}

/**
 * 成長のようす。size は全体の大きさ（子犬のモデルが 1、おとなの柴犬で全長およそ 70cm）、
 * adult は体つきのおとならしさ（0〜1。頭が小さく、足と胴が長くなる）。
 */
export function growth(days: number): { size: number; adult: number } {
  const d = Math.max(0, days);
  const s = stageOfDays(d);
  const from = STAGE_DAYS[s];
  const to = s + 1 < STAGE_DAYS.length ? STAGE_DAYS[s + 1] : FULL_DAY;
  const t = Math.min(1, (d - from) / (to - from));
  const e = 1 - (1 - t) * (1 - t); // はじめに早く、だんだんゆっくり
  const r = RANGE[s];
  return { size: r.size[0] + (r.size[1] - r.size[0]) * e, adult: r.adult[0] + (r.adult[1] - r.adult[0]) * e };
}

/** その段階のうちの、いちばん育った日齢（次の段階の直前）。成長の瞬間を見せる前の姿に使う */
export function capToStage(days: number, stage: number) {
  return stage + 1 < STAGE_DAYS.length ? Math.min(days, STAGE_DAYS[stage + 1] - 0.01) : days;
}

/** 肩までの高さ（cm）。背くらべの柱に使う。k は犬種ごとの体高の比（柴犬が 1） */
export const heightCm = (days: number, k = 1) => Math.round(growth(days).size * 23 * k);

/** おとなの体つき（adult=1 のとき）。子犬は頭が大きく、足と胴が短い */
export const ADULT_SHAPE = {
  head: 0.8, // 頭の大きさ
  leg: 1.28, // 足の長さ
  body: 1.14, // 胴の長さ
  neck: 1.15, // 首の長さ
};
