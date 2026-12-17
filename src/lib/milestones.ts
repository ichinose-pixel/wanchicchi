import type { Pet } from "./types";

const DAY = 86_400_000;

/** うちに来てから何日目か（1日目から数える。game.ts と同じ） */
export const dayNumber = (pet: Pet, now: number) => Math.floor(Math.max(0, now - pet.adoptedAt) / DAY) + 1;

export type Milestone = {
  id: string;
  title: string;
  /** 日記とお祝いに出す一文 */
  text: (name: string) => string;
  /** 達成の条件 */
  done: (pet: Pet, now: number) => boolean;
  /** 未達成のときのヒント（アルバムに出す） */
  hint: string;
};

const together = (n: number, title: string, line: string): Milestone => ({
  id: `day${n}`,
  title,
  text: (name) => line.replace("{n}", name),
  done: (p, now) => dayNumber(p, now) >= n,
  hint: `うちに来て${n}日目`,
});

const count = (id: string, key: keyof Pet["counts"], n: number, title: string, line: string, hint: string): Milestone => ({
  id,
  title,
  text: (name) => line.replace("{n}", name),
  done: (p) => p.counts[key] >= n,
  hint,
});

export const MILESTONES: Milestone[] = [
  count("walk1", "walk", 1, "はじめてのおさんぽ", "{n}とはじめておさんぽに行った。外の世界にどきどき。", "おさんぽに行く"),
  count("treat1", "treat", 1, "はじめてのおやつ", "{n}にはじめておやつをあげた。目がきらきら。", "おやつをあげる"),
  count("bath1", "bath", 1, "はじめてのおふろ", "{n}がはじめておふろに入った。ちょっとこわかったね。", "おふろに入れる"),
  together(3, "うちの子3日目", "{n}がうちに来て3日。おうちにも慣れてきたみたい。"),
  together(7, "1週間記念", "{n}がうちに来て1週間。すっかり家族の一員だね。"),
  {
    id: "streak7",
    title: "7日つづけて会えた",
    text: (n) => `7日つづけて${n}に会いに来た。${n}も毎日まってるよ。`,
    done: (p) => p.visits.best >= 7,
    hint: "7日つづけて会いに来る",
  },
  count("pet100", "pet", 100, "なでなで100回", "{n}を100回なでた。なでられるのが大好き。", "100回なでる"),
  count("walk10", "walk", 10, "おさんぽ10回", "{n}とのおさんぽが10回になった。お気に入りの道もできたね。", "おさんぽに10回行く"),
  {
    id: "bond100",
    title: "なかよし度100",
    text: (n) => `${n}とのなかよし度が100になった。名前を呼ぶとすぐ飛んでくる。`,
    done: (p) => p.bond >= 100,
    hint: "なかよし度を100にする",
  },
  { id: "stage1", title: "子犬になった", text: (n) => `${n}が子犬になった。足どりもしっかりしてきた。`, done: (p) => p.stage >= 1, hint: "大きくなるのを待つ" },
  { id: "stage2", title: "やんちゃ期", text: (n) => `${n}がやんちゃ期に入った。いたずらも増えてきた。`, done: (p) => p.stage >= 2, hint: "大きくなるのを待つ" },
  { id: "stage3", title: "おとなになった", text: (n) => `${n}がおとなになった。立派になったね。`, done: (p) => p.stage >= 3, hint: "大きくなるのを待つ" },
  together(30, "1か月記念", "{n}がうちに来て1か月。いっしょにいるのが当たり前になった。"),
  count("walk50", "walk", 50, "おさんぽ50回", "{n}とのおさんぽが50回になった。近所でもすっかり有名。", "おさんぽに50回行く"),
  {
    id: "bond500",
    title: "なかよし度500",
    text: (n) => `${n}とのなかよし度が500になった。もう言葉がなくても通じ合える。`,
    done: (p) => p.bond >= 500,
    hint: "なかよし度を500にする",
  },
  together(100, "100日記念", "{n}がうちに来て100日。たくさんの思い出ができたね。"),
  together(365, "1年記念", "{n}がうちに来て1年。これからもずっといっしょだよ。"),
];

export const milestoneById = (id: string) => MILESTONES.find((m) => m.id === id);
