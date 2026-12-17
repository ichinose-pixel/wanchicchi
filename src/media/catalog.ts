import type { ImageSourcePropType } from "react-native";
import { PRESETS } from "../lib/defaults";
import type { DogTraits, Mood, Stage } from "../lib/types";
import { DOG_IMAGES } from "./dogs.generated";

/** 写真の場面。docs/demo-dogs-prompt.md のラベルと同じ */
export type Scene = "base" | "idle" | "happy" | "eat" | "sleep" | "sleepy" | "play" | "bath" | "sad" | "pet" | "walk";
/** 写真の年齢帯 */
export type Group = "baby" | "young" | "adult";
export type DogImages = Partial<Record<Group, Partial<Record<Scene, ImageSourcePropType>>>>;

export type DemoDog = {
  id: string;
  breed: string;
  sex: string;
  blurb: string;
  /** 写真がまだないときのイラスト用 */
  traits: DogTraits;
};

export const DEMO_DOGS: DemoDog[] = [
  { id: "shiba", breed: "柴犬", sex: "男の子", blurb: "好奇心いっぱい。ちょっぴり頑固で、甘えるときは全力。", traits: PRESETS[0].traits },
  { id: "poodle", breed: "トイプードル", sex: "女の子", blurb: "人なつっこくて、抱っこが大好き。くるくるの巻き毛。", traits: PRESETS[1].traits },
  { id: "golden", breed: "ゴールデン・レトリバー", sex: "男の子", blurb: "おっとりやさしい。ボール遊びなら一日中でも。", traits: PRESETS[4].traits },
];

export const findDog = (id: string | null | undefined) => DEMO_DOGS.find((d) => d.id === id) ?? null;

export const groupFor = (stage: Stage): Group => (stage <= 1 ? "baby" : stage === 2 ? "young" : "adult");

/** 写真がない場面の代わりに使う場面（成長後は場面が少ないため） */
const FALLBACK: Record<Scene, Scene[]> = {
  base: ["idle"],
  idle: ["base"],
  happy: ["idle"],
  eat: ["idle"],
  sleep: ["idle"],
  sleepy: ["sleep", "idle"],
  play: ["happy", "idle"],
  bath: ["idle"],
  sad: ["idle"],
  pet: ["happy", "idle"],
  walk: ["happy", "idle"],
};

export type Shot = { key: string; source: ImageSourcePropType };

export function hasPhotos(dogId: string | null | undefined) {
  return !!(dogId && DOG_IMAGES[dogId]?.baby?.base);
}

/** 成長段階と場面に合う写真を選ぶ。同じ年齢帯で代わりを探し、最後は子犬の基準写真 */
export function pickShot(dogId: string, stage: Stage, scene: Scene): Shot | null {
  const imgs = DOG_IMAGES[dogId];
  if (!imgs) return null;
  const group = groupFor(stage);
  for (const s of [scene, ...FALLBACK[scene]]) {
    const src = imgs[group]?.[s];
    if (src) return { key: `${group}/${s}`, source: src };
  }
  const base = imgs.baby?.base;
  return base ? { key: "baby/base", source: base } : null;
}

export function sceneForMood(mood: Mood): Scene {
  return ({ happy: "happy", normal: "idle", sad: "sad", sleepy: "sleepy", sleeping: "sleep" } as const)[mood];
}

/** アルバム用：その子の全写真（キー順） */
const GROUP_ORDER: Group[] = ["baby", "young", "adult"];
const SCENE_ORDER: Scene[] = ["base", "idle", "happy", "eat", "play", "walk", "bath", "pet", "sleepy", "sleep", "sad"];

export function allShots(dogId: string): Shot[] {
  const imgs = DOG_IMAGES[dogId];
  if (!imgs) return [];
  return GROUP_ORDER.flatMap((g) =>
    SCENE_ORDER.filter((s) => imgs[g]?.[s]).map((s) => ({ key: `${g}/${s}`, source: imgs[g]![s]! })),
  );
}

export const SHOT_LABEL: Record<string, string> = {
  base: "はじめて会った日",
  idle: "ごろごろ",
  happy: "しっぽぶんぶん",
  eat: "ごはん",
  sleep: "すやすや",
  sleepy: "おおあくび",
  play: "ボールあそび",
  bath: "おふろあがり",
  sad: "おるすばん",
  pet: "なでなで",
  walk: "おさんぽ",
};
export const GROUP_LABEL: Record<Group, string> = { baby: "子犬", young: "やんちゃ期", adult: "おとな" };
