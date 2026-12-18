/**
 * フォトコンテスト：週ごとのお題に、カメラで撮った写真を1枚出す。月曜0時に結果が出て、順位でほねがもらえる。
 *
 * 今は他の人の作品と票は「サンプル」（この端末の中で作るもの）。サーバーをつなげば本物の投稿・投票にできるよう、
 * 見せ方（entries / ranking）と点の数え方をここに分けておく。
 */
import { normalizeBreed, type BreedId } from "./breeds";
import { dayKey, earn, nowFor } from "./game";
import type { Pet } from "./types";

const DAY = 86400000;
const WEEK = 7 * DAY;

export type Theme = { id: string; label: string; text: string; scene: "sleep" | "happy" | "walk" | "idle" | "play" | "eat" };
export const THEMES: Theme[] = [
  { id: "sleep", label: "ねがおグランプリ", text: "いちばん気持ちよさそうな寝顔", scene: "sleep" },
  { id: "smile", label: "えがおコンテスト", text: "思わずこっちも笑っちゃう一枚", scene: "happy" },
  { id: "outing", label: "おでかけフォト", text: "公園・ドッグラン・海辺での一枚", scene: "walk" },
  { id: "pose", label: "キメ顔コンテスト", text: "カメラ目線のベストショット", scene: "idle" },
  { id: "play", label: "あそびざかり賞", text: "夢中であそんでいる瞬間", scene: "play" },
  { id: "food", label: "もぐもぐ大賞", text: "おいしそうに食べている顔", scene: "eat" },
];

/** 月曜0時（日本時間の端末なら日本の月曜）で区切った週の番号 */
export function weekOf(now: number) {
  const d = new Date(now);
  const monday = new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7)).getTime();
  return Math.round((monday - new Date(2026, 0, 5).getTime()) / WEEK);
}
export const weekStart = (week: number) => {
  const base = new Date(2026, 0, 5);
  return new Date(base.getFullYear(), base.getMonth(), base.getDate() + week * 7).getTime();
};
export const themeFor = (week: number) => THEMES[((week % THEMES.length) + THEMES.length) % THEMES.length];

/** 応募作品（自分のもの以外はサンプル） */
export type Entry = { id: string; name: string; owner: string; dog: BreedId; group: "baby" | "young" | "adult"; votes: number; mine?: boolean; uri?: string };

const NAMES = ["むぎ", "こたろう", "ラテ", "あずき", "ハル", "もも", "ジロー", "きなこ", "ココ", "テツ", "ソラ", "まる", "ベル", "ちくわ"];
const OWNERS = ["さくらさん", "ゆうたさん", "みかさん", "けんさん", "なつさん", "りょうさん", "あやさん", "しょうさん", "えみさん", "たくさん"];
const DOGS: Entry["dog"][] = ["shiba", "poodle", "dachshund"];
const GROUPS: Entry["group"][] = ["baby", "young", "adult"];

function seeded(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const hash = (s: string) => [...s].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) | 0, 7);

/** その週の進み具合（0〜1） */
export const progressOf = (week: number, now: number) => Math.max(0, Math.min(1, (now - weekStart(week)) / WEEK));

/** その週のサンプル作品と票（週の進み具合に合わせて票が増える） */
export function sampleEntries(week: number, now: number, liked: string[] = []): Entry[] {
  const rand = seeded(week * 977 + 13);
  const prog = 0.15 + 0.85 * progressOf(week, now);
  // 名前は重ならないように、週ごとに並べかえて順に使う
  const names = NAMES.map((n) => [rand(), n] as const)
    .sort((a, b) => a[0] - b[0])
    .map(([, n]) => n);
  return Array.from({ length: 11 }, (_, i) => {
    const id = `w${week}-${i}`;
    const final = Math.round(40 + rand() * rand() * 520);
    return {
      id,
      name: names[i % names.length],
      owner: OWNERS[Math.floor(rand() * OWNERS.length)],
      dog: DOGS[Math.floor(rand() * DOGS.length)],
      group: GROUPS[Math.floor(rand() * GROUPS.length)],
      votes: Math.round(final * prog) + (liked.includes(id) ? 1 : 0),
    };
  });
}

/** 自分の作品の票（なかよし度と写真で少し変わる。出した時から週の終わりまでに増える） */
export function myVotes(pet: Pet, now: number) {
  const c = pet.contest;
  if (!c) return 0;
  const end = weekStart(c.week + 1);
  const prog = Math.max(0, Math.min(1, (now - c.at) / Math.max(DAY, end - c.at)));
  const final = 60 + Math.min(220, pet.bond * 1.2) + (Math.abs(hash(c.photoId)) % 160);
  return Math.round(final * (0.1 + 0.9 * prog));
}

export function ranking(pet: Pet, week: number, now: number): Entry[] {
  const list = sampleEntries(week, now, pet.contestLikes.day === dayKey(now) ? pet.contestLikes.ids : []);
  const c = pet.contest;
  if (c && c.week === week) list.push({ id: "mine", name: pet.name, owner: "あなた", dog: normalizeBreed(pet.dogId), group: "baby", votes: myVotes(pet, now), mine: true, uri: c.uri });
  return list.sort((a, b) => b.votes - a.votes);
}

/** 順位ごとのほね */
export const prizeFor = (rank: number) => (rank === 1 ? 300 : rank <= 3 ? 150 : rank <= 6 ? 80 : 40);
export const ENTRY_BONES = 20;
export const LIKE_BONES = 2;
export const LIKES_PER_DAY = 5;

/** 写真を出す（週に1枚。出し直すと差し替え。参加のほねは最初の1回だけ） */
export function enter(pet: Pet, photo: { id: string; uri: string }): { pet: Pet; got: number } {
  const now = nowFor(pet);
  const week = weekOf(now);
  const first = !pet.contest || pet.contest.week !== week;
  if (pet.contest && pet.contest.week < week && !pet.contest.claimed) pet = claim(pet).pet;
  const next: Pet = { ...pet, contest: { week, photoId: photo.id, uri: photo.uri, at: first ? now : pet.contest!.at, claimed: false } };
  return first ? { pet: earn(next, ENTRY_BONES, "other", now).pet, got: ENTRY_BONES } : { pet: next, got: 0 };
}

/** 終わった週の結果（まだ受け取っていなければ） */
export function result(pet: Pet): { week: number; rank: number; of: number; prize: number; entries: Entry[] } | null {
  const c = pet.contest;
  const now = nowFor(pet);
  if (!c || c.claimed || c.week >= weekOf(now)) return null;
  const end = weekStart(c.week + 1);
  const entries = ranking(pet, c.week, end);
  const rank = entries.findIndex((e) => e.mine) + 1;
  return { week: c.week, rank, of: entries.length, prize: prizeFor(rank), entries };
}

export function claim(pet: Pet): { pet: Pet; got: number } {
  const r = result(pet);
  if (!r || !pet.contest) return { pet, got: 0 };
  const now = nowFor(pet);
  const next: Pet = { ...pet, contest: { ...pet.contest, claimed: true }, contestWins: r.rank === 1 ? pet.contestWins + 1 : pet.contestWins };
  return { pet: earn(next, r.prize, "other", now).pet, got: r.prize };
}

/** ほかの子にいいね（1日5回まで。いいねするとほねが少しもらえる） */
export function like(pet: Pet, id: string): { pet: Pet; ok: boolean; got: number } {
  const now = nowFor(pet);
  const today = dayKey(now);
  const likes = pet.contestLikes.day === today ? pet.contestLikes : { day: today, ids: [] };
  if (likes.ids.includes(id) || likes.ids.length >= LIKES_PER_DAY) return { pet, ok: false, got: 0 };
  const next: Pet = { ...pet, contestLikes: { day: today, ids: [...likes.ids, id] } };
  return { pet: earn(next, LIKE_BONES, "other", now).pet, ok: true, got: LIKE_BONES };
}
