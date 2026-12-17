/**
 * ほね（アプリ内のポイント）と、ショップ・ガチャ。
 *
 * ほねはお世話・おでかけ・できたこと・毎日のボーナス（のちにミニゲームとフォトコンテスト）でたまる。
 * 今は本物のお金とはつながっていない（ストアの課金は入れていない）。
 * 将来ほねを買えるようにするときも、ここの「ほねで交換する」流れはそのまま使える。
 */
import { dayKey, earn, log, nowFor } from "./game";
import { OUTFITS, outfitById } from "./outfits";
import type { Pet, RoomSlot } from "./types";

export type ShopKind = "snack" | "outfit" | "room";
export type Rarity = 1 | 2 | 3;
export type ShopItem = {
  id: string;
  kind: ShopKind;
  label: string;
  text: string;
  /** ほねの数。null ならガチャでしか出ない */
  price: number | null;
  rarity: Rarity;
  /** おへやの物の置き場所 */
  slot?: RoomSlot;
  /** 絵の色（おへやの物・おやつ） */
  color?: string;
  accent?: string;
};

export { CARE_BONES, CARE_CAP, earn, MILESTONE_BONES, START_BONES } from "./game";
/** ガチャ1回 */
export const GACHA_PRICE = 100;
/** ガチャで、もう持っているものが出たときに返すほね */
export const DUP_REFUND = 30;

const SNACKS: ShopItem[] = [
  { id: "snack-jerky", kind: "snack", label: "ささみジャーキー", text: "定番のごほうび。きげんがよくなる", price: 20, rarity: 1, color: "#C9784A", accent: "#F3D2A8" },
  { id: "snack-imo", kind: "snack", label: "ほしいも", text: "あまくて、おなかも少しふくれる", price: 25, rarity: 1, color: "#E8A23A", accent: "#F7D88A" },
  { id: "snack-milk", kind: "snack", label: "やぎミルク", text: "ごくごく。おなかとごきげんに", price: 30, rarity: 1, color: "#F4F1E8", accent: "#8FB8DE" },
  { id: "snack-cake", kind: "snack", label: "わんこケーキ", text: "とくべつな日に。なかよし度がぐっと上がる", price: 80, rarity: 2, color: "#FFF4EC", accent: "#E8574A" },
];

const ROOM: ShopItem[] = [
  { id: "bed-sakura", kind: "room", slot: "bed", label: "さくら色のベッド", text: "ふかふかの丸いベッド", price: 150, rarity: 2, color: "#E9A3B4", accent: "#FFF6F2" },
  { id: "bed-mint", kind: "room", slot: "bed", label: "ミントのベッド", text: "すっきりした色の丸いベッド", price: 150, rarity: 2, color: "#86C8B4", accent: "#F4FBF8" },
  { id: "bed-navy", kind: "room", slot: "bed", label: "星空のベッド", text: "ガチャだけの、夜空の色", price: null, rarity: 3, color: "#33406E", accent: "#F4D35E" },
  { id: "rug-lemon", kind: "room", slot: "rug", label: "レモンのラグ", text: "部屋がぱっと明るくなる", price: 120, rarity: 2, color: "#F3DC8C", accent: "#E2B94C" },
  { id: "rug-sky", kind: "room", slot: "rug", label: "そら色のラグ", text: "おひるねにちょうどいい", price: 120, rarity: 2, color: "#BBD7EE", accent: "#7FA6CF" },
  { id: "rug-cookie", kind: "room", slot: "rug", label: "クッキーのラグ", text: "ガチャだけの、焼き菓子の柄", price: null, rarity: 2, color: "#E3B98A", accent: "#9A6236" },
  { id: "toy-rope", kind: "room", slot: "toy", label: "ロープのおもちゃ", text: "ひっぱりっこに", price: 60, rarity: 1, color: "#E8574A", accent: "#F3EFE6" },
  { id: "toy-duck", kind: "room", slot: "toy", label: "アヒルのおもちゃ", text: "かむとプーと鳴く", price: 90, rarity: 2, color: "#F6CF45", accent: "#F08A3C" },
  { id: "toy-donut", kind: "room", slot: "toy", label: "ドーナツのぬいぐるみ", text: "ガチャだけの、ふわふわドーナツ", price: null, rarity: 3, color: "#E9B07A", accent: "#F2A7B8" },
];

/** きせかえ（ショップのもの）。値段と出やすさだけここで決める */
const OUTFIT_PRICE: Record<string, { price: number | null; rarity: Rarity; text: string }> = {
  "collar-pink": { price: 100, rarity: 2, text: "あまい色の首輪" },
  "collar-sky": { price: 100, rarity: 2, text: "金の鈴がついた首輪" },
  "collar-rainbow": { price: null, rarity: 3, text: "ガチャだけの、にじ色" },
  "bandana-check": { price: 120, rarity: 2, text: "おでかけにぴったり" },
  "bandana-mikan": { price: 120, rarity: 2, text: "みかん柄のバンダナ" },
  "bandana-sakura2": { price: null, rarity: 2, text: "ガチャだけの、夜桜の柄" },
  "bandana-gold": { price: null, rarity: 3, text: "ガチャだけの、きんいろ" },
};
const OUTFIT_ITEMS: ShopItem[] = OUTFITS.filter((o) => o.shop).map((o) => ({
  id: o.id,
  kind: "outfit" as const,
  label: o.label,
  color: o.color,
  accent: o.accent,
  ...(OUTFIT_PRICE[o.id] ?? { price: 100, rarity: 2 as Rarity, text: "" }),
}));

export const SHOP: ShopItem[] = [...SNACKS, ...OUTFIT_ITEMS, ...ROOM];
export const itemById = (id: string | null | undefined) => SHOP.find((i) => i.id === id) ?? null;
export const isOwned = (pet: Pet, id: string) => pet.owned.includes(id);

export type ShopResult = { pet: Pet; ok: boolean; say: string; item?: ShopItem; dup?: boolean };

/** その日はじめて開いたときのボーナス（連続日数で少しずつ増える） */
export function dailyBonus(pet: Pet, now = nowFor(pet)): { pet: Pet; got: number } {
  const today = dayKey(now);
  if (pet.wallet.bonusDay === today) return { pet, got: 0 };
  const streak = pet.visits.last === today ? pet.visits.streak : 1;
  const amount = 30 + 10 * Math.min(Math.max(streak - 1, 0), 4);
  return earn({ ...pet, wallet: { ...pet.wallet, bonusDay: today } }, amount, "other", now);
}

/** ショップで買う */
export function buy(pet: Pet, id: string): ShopResult {
  const item = itemById(id);
  if (!item || item.price === null) return { pet, ok: false, say: "ショップにはないみたい" };
  if (item.kind !== "snack" && isOwned(pet, id)) return { pet, ok: false, say: "もう持っているよ" };
  if (pet.wallet.bones < item.price) return { pet, ok: false, say: `ほねがあと${item.price - pet.wallet.bones}こ足りない` };
  const paid: Pet = { ...pet, wallet: { ...pet.wallet, bones: pet.wallet.bones - item.price } };
  return { pet: receive(paid, item), ok: true, say: `${item.label}を手に入れた！`, item };
}

function receive(pet: Pet, item: ShopItem): Pet {
  if (item.kind === "snack") return { ...pet, snacks: { ...pet.snacks, [item.id]: (pet.snacks[item.id] ?? 0) + 1 } };
  return { ...pet, owned: [...pet.owned, item.id] };
}

const RARITY_WEIGHT: Record<Rarity, number> = { 1: 60, 2: 30, 3: 10 };
/** ガチャの出やすさ（表示用。合計100） */
export const GACHA_ODDS = RARITY_WEIGHT;
export const gachaPool = (r: Rarity) => SHOP.filter((i) => i.rarity === r);

/** ガチャを1回まわす。もう持っているものが出たら、ほねを少し返す */
export function gacha(pet: Pet, rand: () => number = Math.random): ShopResult {
  if (pet.wallet.bones < GACHA_PRICE) return { pet, ok: false, say: `ほねがあと${GACHA_PRICE - pet.wallet.bones}こ足りない` };
  let r = rand() * 100;
  let rarity: Rarity = 1;
  for (const k of [3, 2, 1] as Rarity[]) {
    if (r < RARITY_WEIGHT[k]) {
      rarity = k;
      break;
    }
    r -= RARITY_WEIGHT[k];
  }
  const pool = gachaPool(rarity);
  const item = pool[Math.floor(rand() * pool.length) % pool.length];
  const paid: Pet = { ...pet, wallet: { ...pet.wallet, bones: pet.wallet.bones - GACHA_PRICE }, gachaCount: (pet.gachaCount ?? 0) + 1 };
  if (item.kind !== "snack" && isOwned(pet, item.id)) {
    return { pet: { ...paid, wallet: { ...paid.wallet, bones: paid.wallet.bones + DUP_REFUND } }, ok: true, say: `もう持っていたので、ほね${DUP_REFUND}こにかえたよ`, item, dup: true };
  }
  return { pet: receive(paid, item), ok: true, say: `${item.label}が出た！`, item };
}

/** 買ったおやつをあげる（1日の回数制限なし。そのかわりほねで買う） */
export function giveSnack(pet: Pet, id: string): ShopResult {
  const item = itemById(id);
  if (!item || item.kind !== "snack" || !(pet.snacks[id] > 0)) return { pet, ok: false, say: "そのおやつは持っていないよ" };
  if (pet.sleeping) return { pet, ok: false, say: `${pet.name}はすやすや眠っている…` };
  const now = nowFor(pet);
  const s = { ...pet.stats };
  const up = (k: keyof typeof s, n: number) => (s[k] = Math.min(100, s[k] + n));
  let bond = 2;
  let say = "これ だいすき！";
  if (id === "snack-jerky") (up("happy", 15), (say = "ジャーキー！ もぐもぐ"));
  if (id === "snack-imo") (up("happy", 12), up("hunger", 10), (say = "あまーい！"));
  if (id === "snack-milk") (up("happy", 10), up("hunger", 15), (say = "ごくごく…ぷはー"));
  if (id === "snack-cake") (up("happy", 30), up("hunger", 10), (bond = 6), (say = "ケーキだ〜！ しあわせ…"));
  let next: Pet = {
    ...pet,
    stats: s,
    bond: pet.bond + bond,
    snacks: { ...pet.snacks, [id]: pet.snacks[id] - 1 },
    counts: { ...pet.counts, treat: pet.counts.treat + 1 },
  };
  if (id === "snack-cake") next = log(next, now, `${pet.name}に、わんこケーキをあげた。夢中で食べていた。`);
  return { pet: next, ok: true, say, item };
}

/** おへやに置く（同じ場所のものは入れかわる）。null でしまう */
export function place(pet: Pet, slot: RoomSlot, id: string | null): Pet {
  if (id && (!isOwned(pet, id) || itemById(id)?.slot !== slot)) return pet;
  return { ...pet, room: { ...pet.room, [slot]: id } };
}

/** 身につける（ショップのきせかえは持っているときだけ） */
export function ownsOutfit(pet: Pet, id: string) {
  const o = outfitById(id);
  return !!o && (!o.shop || isOwned(pet, id));
}
