import { geminiAnalyze } from "./providers/google.js";
import { type DogTraits } from "./traits.js";

export const MEDIA_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"] as const;
export type MediaType = (typeof MEDIA_TYPES)[number];

/**
 * 写真の読み取りの方式。gemini（Google の Gemini API。1回ごとに料金がかかる）または mock（固定の値を返す。無料）。
 * ANALYZE_PROVIDER で選ぶ。指定がなければ、GEMINI_API_KEY があるときだけ gemini（うっかり料金がかからないように）。
 */
export const analyzeProvider = (process.env.ANALYZE_PROVIDER ?? (process.env.GEMINI_API_KEY ? "gemini" : "mock")) as "gemini" | "mock";

/** 試験用の読み取り結果（赤柴）。通信も料金もなし */
export const MOCK_TRAITS: DogTraits = {
  isDog: true,
  hasPerson: false,
  inappropriate: false,
  breedGuess: "柴犬（試験用の値）",
  coatBase: "#C8742E",
  coatAccent: "#F6EBD9",
  coatThird: "#F6EBD9",
  pattern: "chest",
  earType: "erect",
  muzzle: "medium",
  fur: "fluffy",
  tail: "curled",
  eyeColor: "#3A2618",
  noseColor: "#1E1A1A",
  sizeClass: "small",
  charmPoint: "試験用の読み取り結果です",
};

export async function analyze(imageBase64: string, mediaType: MediaType): Promise<DogTraits> {
  if (analyzeProvider === "mock") return MOCK_TRAITS;
  return geminiAnalyze(imageBase64, mediaType);
}

/** 3Dモデル作りに使ってよい写真か。だめなら利用者に見せる理由 */
export function photoProblem(t: Pick<DogTraits, "isDog" | "hasPerson" | "inappropriate">): string | null {
  if (t.inappropriate) return "この写真は使えません。別の写真をえらんでください";
  if (!t.isDog) return "犬が写っている写真をえらんでください";
  if (t.hasPerson) return "人が写っていない写真をえらんでください（写真は3Dモデル作りの委託先にも送られます）";
  return null;
}
