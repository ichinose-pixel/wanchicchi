import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { HttpError } from "./http.js";
import { DogTraitsSchema, type DogTraits } from "./traits.js";

export const MEDIA_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"] as const;
export type MediaType = (typeof MEDIA_TYPES)[number];

/**
 * 写真の読み取りの方式。claude（Claude API。1回ごとに料金がかかる）または mock（固定の値を返す。無料）。
 * ANALYZE_PROVIDER で選ぶ。指定がなければ、ANTHROPIC_API_KEY があるときだけ claude（うっかり料金がかからないように）。
 */
export const analyzeProvider = (process.env.ANALYZE_PROVIDER ?? (process.env.ANTHROPIC_API_KEY ? "claude" : "mock")) as "claude" | "mock";

let client: Anthropic | null = null;

const PROMPT = `あなたは犬の見た目をイラスト用の特徴に落とし込む専門家です。
この写真の犬を「子犬の頃の姿」としてイラストで再現するため、見た目の特徴を読み取ってください。
- 写真の犬が成犬でも、子犬時代に同じだったはずの毛色・模様・耳・顔立ちを答えてください。
- 色は照明の影響を差し引いた実際の毛色を #RRGGBB で。
- 犬が写っていない場合は isDog=false にし、他の項目は柴犬風の標準的な値で埋めてください。
- 人が写っているか（hasPerson）と、子ども向けアプリにふさわしくない写真か（inappropriate）も答えてください。`;

async function claudeAnalyze(imageBase64: string, mediaType: MediaType) {
  // 認証は環境変数 ANTHROPIC_API_KEY（またはローカルなら `ant auth login`）から自動取得
  client ??= new Anthropic();
  const response = await client.beta.messages.parse({
    model: "claude-opus-5-5",
    max_tokens: 4000,
    // 安全分類で断られた場合に自動で別モデルが引き継ぐ（サーバー側フォールバック）
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    // 単純な読み取りタスクなので低めの effort で速度を優先
    output_config: { effort: "low", format: betaZodOutputFormat(DogTraitsSchema) },
    messages: [
      {
        role: "user",
        content: [
          { type: "image", source: { type: "base64", media_type: mediaType, data: imageBase64 } },
          { type: "text", text: PROMPT },
        ],
      },
    ],
  });
  if (response.stop_reason === "refusal") throw new HttpError(422, "この写真は解析できませんでした");
  if (!response.parsed_output) throw new HttpError(502, "解析結果を読み取れませんでした");
  return response.parsed_output;
}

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
  return claudeAnalyze(imageBase64, mediaType);
}

/** 3Dモデル作りに使ってよい写真か。だめなら利用者に見せる理由 */
export function photoProblem(t: Pick<DogTraits, "isDog" | "hasPerson" | "inappropriate">): string | null {
  if (t.inappropriate) return "この写真は使えません。別の写真をえらんでください";
  if (!t.isDog) return "犬が写っている写真をえらんでください";
  if (t.hasPerson) return "人が写っていない写真をえらんでください（写真は3Dモデル作りの委託先にも送られます）";
  return null;
}
