/**
 * 評価用の案内：アプリの一連の体験（むかえる→お世話→しつけ→おさんぽ→成長の瞬間×3→おとなと暮らす）を
 * 30分ほどで通して見るための順番と、それぞれ済んだかどうか。製品版では APP_CONFIG.evalMode を false にして隠す。
 */
import type { Pet } from "./types";

export type EvalStep = { title: string; how: string; done: (p: Pet) => boolean };

export const EVAL_STEPS: EvalStep[] = [
  { title: "むかえる", how: "柴犬をえらんで名前をつける", done: () => true },
  { title: "お世話", how: "ごはん・なでる（犬をタップ）・おふろ", done: (p) => p.counts.feed > 0 && p.counts.pet > 0 && p.counts.bath > 0 },
  { title: "しつけ", how: "「しつけ・芸」で芸を練習する", done: (p) => Object.keys(p.tricks).length > 0 },
  { title: "おさんぽ", how: "おさんぽに行って、おみやげをもらう", done: (p) => p.counts.walk > 0 },
  { title: "成長の瞬間：子犬", how: "下の「次の段階へ」→ ホームに戻る", done: (p) => p.grownSeen >= 1 },
  { title: "成長の瞬間：やんちゃ期", how: "走り回る・スリッパ・呼んでも来ない、を眺める", done: (p) => p.grownSeen >= 2 },
  { title: "成長の瞬間：おとな", how: "育て方で性格が決まる", done: (p) => p.grownSeen >= 3 },
  { title: "おとなと暮らす", how: "足もとでふせる・玄関で待つ・芸を自分から見せる", done: (p) => p.grownSeen >= 3 && p.counts.pet + p.counts.feed + p.counts.play > 6 },
];

/** 次にやる順番（すべて済んだら -1） */
export const nextEvalStep = (p: Pet) => EVAL_STEPS.findIndex((s) => !s.done(p));
