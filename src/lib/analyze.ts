import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { Platform } from "react-native";
import { isHex, toHex, luminance, shade } from "./color";
import { DEFAULT_TRAITS } from "./defaults";
import type { DogTraits } from "./types";

import { signedPost } from "./attest";
import { hasServer } from "./server";

export { hasServer };

export type Prepared = { dataUri: string; base64: string };

/** 送信・保存用に 640px に縮小した JPEG を作る */
export async function prepareImage(uri: string): Promise<Prepared> {
  const ref = await ImageManipulator.manipulate(uri).resize({ width: 640 }).renderAsync();
  const out = await ref.saveAsync({ base64: true, compress: 0.7, format: SaveFormat.JPEG });
  const base64 = out.base64 ?? "";
  return { base64, dataUri: `data:image/jpeg;base64,${base64}` };
}

export type AnalyzeResult = { traits: DogTraits; source: "ai" | "local"; note?: string; problem?: string };

/** 使えない写真（不適切）か。人が写っていても塗り替え（段階1）には使えるが、3Dモデル作り（段階2）では断られる */
function problemOf(t: { inappropriate?: unknown; hasPerson?: unknown } | undefined): { problem?: string; person: boolean } {
  if (t?.inappropriate === true) return { problem: "この写真は使えません。別の写真をえらんでください", person: false };
  return { person: t?.hasPerson === true };
}

export async function analyzeDog(img: Prepared): Promise<AnalyzeResult> {
  if (hasServer) {
    try {
      const res = await signedPost("/analyze", { imageBase64: img.base64, mediaType: "image/jpeg", consent: true });
      const body = await res.json();
      if (!res.ok) throw new Error(body?.error ?? `HTTP ${res.status}`);
      const { problem, person } = problemOf(body.traits);
      return { traits: sanitize(body.traits), source: "ai", problem, note: person ? "人が写っています。専用の3Dモデルを作るときは、人が写っていない写真をえらんでください。" : undefined };
    } catch (e) {
      const local = await localGuess(img.dataUri);
      return { ...local, note: `AI解析に失敗したため簡易解析にしました（${(e as Error).message}）` };
    }
  }
  return localGuess(img.dataUri);
}

/** サーバーの返り値を信用しすぎないよう、型と値を検査して既定値で補う */
function sanitize(t: Partial<DogTraits> | undefined): DogTraits {
  const d = DEFAULT_TRAITS;
  const oneOf = <K extends keyof DogTraits>(k: K, list: readonly DogTraits[K][]) =>
    list.includes(t?.[k] as DogTraits[K]) ? (t![k] as DogTraits[K]) : d[k];
  const color = (k: "coatBase" | "coatAccent" | "coatThird" | "eyeColor" | "noseColor") => (isHex(t?.[k]) ? t![k]! : d[k]);
  const text = (k: "breedGuess" | "charmPoint") => (typeof t?.[k] === "string" ? t![k]!.slice(0, 40) : d[k]);
  return {
    isDog: t?.isDog !== false,
    breedGuess: text("breedGuess"),
    charmPoint: text("charmPoint"),
    coatBase: color("coatBase"),
    coatAccent: color("coatAccent"),
    coatThird: color("coatThird"),
    eyeColor: color("eyeColor"),
    noseColor: color("noseColor"),
    pattern: oneOf("pattern", ["solid", "chest", "mask", "saddle", "spots", "tricolor"]),
    earType: oneOf("earType", ["floppy", "erect", "semi"]),
    muzzle: oneOf("muzzle", ["short", "medium", "long"]),
    fur: oneOf("fur", ["smooth", "fluffy", "curly"]),
    tail: oneOf("tail", ["curled", "straight", "short"]),
    sizeClass: oneOf("sizeClass", ["small", "medium", "large"]),
  };
}

/**
 * オフライン時の簡易解析：写真中央付近の色から毛色だけ推定する（Web のみ）。
 * 形の特徴は利用者に調整してもらう。
 */
async function localGuess(dataUri: string): Promise<AnalyzeResult> {
  const note = "AI解析サーバー未接続のため、毛色だけ推定しました。耳や模様は下で調整してください。";
  if (Platform.OS !== "web" || typeof document === "undefined") {
    return { traits: DEFAULT_TRAITS, source: "local", note: "AI解析サーバー未接続です。見た目を下で調整してください。" };
  }
  const img = new Image();
  img.src = dataUri;
  await img.decode();
  const c = document.createElement("canvas");
  c.width = c.height = 48;
  const ctx = c.getContext("2d")!;
  ctx.drawImage(img, 0, 0, 48, 48);
  const px = ctx.getImageData(12, 12, 24, 24).data; // 中央 50%
  // 明るさで2群に分けて、多い方を地色・少ない方をアクセントに
  const all: [number, number, number][] = [];
  for (let i = 0; i < px.length; i += 4) all.push([px[i], px[i + 1], px[i + 2]]);
  const avg = (a: [number, number, number][]) =>
    a.length ? toHex(...([0, 1, 2].map((j) => a.reduce((s, p) => s + p[j], 0) / a.length) as [number, number, number])) : "#999999";
  const mid = luminance(avg(all));
  const dark = all.filter((p) => (p[0] * 0.299 + p[1] * 0.587 + p[2] * 0.114) / 255 < mid);
  const light = all.filter((p) => (p[0] * 0.299 + p[1] * 0.587 + p[2] * 0.114) / 255 >= mid);
  const [major, minor] = dark.length >= light.length ? [dark, light] : [light, dark];
  const base = avg(major);
  const accent = minor.length > all.length * 0.2 ? avg(minor) : shade(base, 0.35);
  return {
    traits: { ...DEFAULT_TRAITS, coatBase: base, coatAccent: accent, coatThird: accent, breedGuess: "ミックス", charmPoint: "写真そっくりの毛色" },
    source: "local",
    note,
  };
}
