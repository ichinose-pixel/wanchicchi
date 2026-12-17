/**
 * 3Dモデルがある子の一覧と、成長による体つきの変化。
 * モデルは scripts/dog3d/rig.py で骨と動きを付けた GLB（子犬の姿）。
 * まだモデルのない子は、これまでどおり写真で表示する。
 */

const MODELS: Record<string, number> = {
  shiba: require("../../assets/models/shiba.glb"),
};

export const modelFor = (dogId: string | null | undefined): number | null => (dogId && MODELS[dogId]) || null;

/** 日齢ごとの目安（その間はなめらかにつなぐ） */
const GROWTH: { day: number; size: number; adult: number }[] = [
  { day: 0, size: 0.85, adult: 0 },
  { day: 2, size: 1.0, adult: 0.05 },
  { day: 7, size: 1.25, adult: 0.4 },
  { day: 21, size: 1.55, adult: 0.9 },
  { day: 45, size: 1.65, adult: 1 },
];

/**
 * 成長のようす。size は全体の大きさ（子犬のモデルが 1、おとなの柴犬で全長およそ 70cm）、
 * adult は体つきのおとならしさ（0〜1。頭が小さく、足と胴が長くなる）。毎日少しずつ変わる。
 */
export function growth(days: number): { size: number; adult: number } {
  const d = Math.max(0, days);
  for (let i = 1; i < GROWTH.length; i++) {
    const a = GROWTH[i - 1];
    const b = GROWTH[i];
    if (d <= b.day) {
      const t = (d - a.day) / (b.day - a.day);
      const e = t * t * (3 - 2 * t);
      return { size: a.size + (b.size - a.size) * e, adult: a.adult + (b.adult - a.adult) * e };
    }
  }
  const last = GROWTH[GROWTH.length - 1];
  return { size: last.size, adult: last.adult };
}

/** おとなの体つき（adult=1 のとき）。子犬は頭が大きく、足と胴が短い */
export const ADULT_SHAPE = {
  head: 0.8, // 頭の大きさ
  leg: 1.28, // 足の長さ
  body: 1.14, // 胴の長さ
  neck: 1.15, // 首の長さ
};
