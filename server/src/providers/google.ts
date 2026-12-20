/**
 * Google（Gemini API）で、写真の読み取りと「4方向の子犬の絵」を作る。
 *
 * 公式 SDK（@google/genai。github.com/googleapis/js-genai）で確かめたこと：
 *   - キーは環境変数 GEMINI_API_KEY（Google AI Studio で発行）。サーバーの秘密の環境変数にだけ置く
 *   - 読み取り：generateContent に写真と文を渡し、responseJsonSchema で決まった形の JSON を返させる
 *   - 絵：画像モデル（Nano Banana の系統）に写真と文を渡すと、inlineData で画像が返る
 * モデル名は SDK の一覧にあるもの。値段は Google の料金表で確かめる（この環境からは読めない）。
 *   GEMINI_TEXT_MODEL（既定 gemini-flash-latest）、GEMINI_IMAGE_MODEL（既定 gemini-3.1-flash-image）
 */
import { GoogleGenAI, type Part } from "@google/genai";
import { z } from "zod";
import { HttpError } from "../http.js";
import { DogTraitsSchema, type DogTraits } from "../traits.js";

let client: GoogleGenAI | null = null;
function ai(): GoogleGenAI {
  if (client) return client;
  if (!process.env.GEMINI_API_KEY) throw new Error("GEMINI_API_KEY が設定されていません");
  client = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  return client;
}
/** 試験用に差し替える */
export function setClientForTest(c: unknown) {
  client = c as GoogleGenAI | null;
}

const TEXT_MODEL = () => process.env.GEMINI_TEXT_MODEL ?? "gemini-flash-latest";
const IMAGE_MODEL = () => process.env.GEMINI_IMAGE_MODEL ?? "gemini-3.1-flash-image";

export const ANALYZE_PROMPT = `あなたは犬の見た目をイラスト用の特徴に落とし込む専門家です。
この写真の犬を「子犬の頃の姿」としてイラストで再現するため、見た目の特徴を読み取ってください。
- 写真の犬が成犬でも、子犬時代に同じだったはずの毛色・模様・耳・顔立ちを答えてください。
- 色は照明の影響を差し引いた実際の毛色を #RRGGBB で。
- 犬が写っていない場合は isDog=false にし、他の項目は柴犬風の標準的な値で埋めてください。
- 人が写っているか（hasPerson）と、子ども向けアプリにふさわしくない写真か（inappropriate）も答えてください。`;

const SCHEMA = z.toJSONSchema(DogTraitsSchema);

/** 写真 → 犬の見た目の特徴 */
export async function geminiAnalyze(imageBase64: string, mediaType: string): Promise<DogTraits> {
  const res = await ai().models.generateContent({
    model: TEXT_MODEL(),
    contents: [{ role: "user", parts: [{ inlineData: { mimeType: mediaType, data: imageBase64 } }, { text: ANALYZE_PROMPT }] }],
    config: { responseMimeType: "application/json", responseJsonSchema: SCHEMA },
  });
  if (res.promptFeedback?.blockReason) throw new HttpError(422, "この写真は解析できませんでした");
  const text = res.text;
  if (!text) throw new HttpError(502, "解析結果を読み取れませんでした");
  const parsed = DogTraitsSchema.safeParse(JSON.parse(text));
  if (!parsed.success) throw new HttpError(502, "解析結果を読み取れませんでした");
  return parsed.data;
}

/** 4方向（Meshy の Multi-Image to 3D は1枚目を正面として読む） */
export const VIEWS = [
  { key: "front", text: "front view, facing the camera directly" },
  { key: "left", text: "left side view, full profile, head pointing to the left of the image" },
  { key: "back", text: "back view, seen from directly behind, tail visible" },
  { key: "right", text: "right side view, full profile, head pointing to the right of the image" },
] as const;

/** 既成の3犬種の元の絵と同じ描き方（1匹・4本足で立つ・口を閉じる・しっぽが見える・無地の背景） */
export function viewPrompt(view: (typeof VIEWS)[number], hasFront: boolean): string {
  return [
    "Create one image of the same dog as in the reference photo, as a cute young puppy (about 3 months old).",
    "Keep its exact coat colors, markings, ear shape, fur length and texture.",
    hasFront ? "It must be the same puppy as in the second reference image (the front view): same proportions, colors and markings." : "",
    `Camera: ${view.text}, at the puppy's shoulder height, orthographic-like, no perspective distortion.`,
    "Pose: standing on all four legs, neutral pose, mouth closed, tail visible, whole body in frame with margin.",
    "Style: realistic photo look, soft even studio lighting, no harsh shadows, plain light gray seamless background, no floor shadow.",
    "Only one dog. No people, no collar, no clothes, no props, no text.",
  ]
    .filter(Boolean)
    .join(" ");
}

function imageOf(parts: Part[] | undefined): { data: Buffer; mediaType: string } | null {
  const p = parts?.find((x) => x.inlineData?.data);
  if (!p?.inlineData?.data) return null;
  return { data: Buffer.from(p.inlineData.data, "base64"), mediaType: p.inlineData.mimeType ?? "image/png" };
}

async function oneView(photo: Part, front: Part | null, view: (typeof VIEWS)[number]) {
  const res = await ai().models.generateContent({
    model: IMAGE_MODEL(),
    contents: [{ role: "user", parts: [photo, ...(front ? [front] : []), { text: viewPrompt(view, !!front) }] }],
    config: { responseModalities: ["IMAGE"], imageConfig: { aspectRatio: "1:1" } },
  });
  if (res.promptFeedback?.blockReason) throw new HttpError(422, "この写真では作れませんでした。犬だけが写った別の写真でお試しください");
  const img = imageOf(res.candidates?.[0]?.content?.parts);
  if (!img) {
    const why = res.candidates?.[0]?.finishReason;
    if (why && /SAFETY|PROHIBITED|BLOCK|IMAGE_SAFETY/.test(String(why))) throw new HttpError(422, "この写真では作れませんでした。犬だけが写った別の写真でお試しください");
    throw new Error(`Gemini から絵が返りませんでした（${why ?? "理由不明"}）`);
  }
  return img;
}

/** 写真 → 4方向の子犬の絵。まず正面を作り、残りは正面も参照してそろえる */
export async function geminiViews(input: { photo: Buffer; mediaType: string; signal: AbortSignal }): Promise<{ data: Buffer; mediaType: string }[]> {
  const photo: Part = { inlineData: { mimeType: input.mediaType, data: input.photo.toString("base64") } };
  const front = await oneView(photo, null, VIEWS[0]);
  if (input.signal.aborted) throw new Error("aborted");
  const frontPart: Part = { inlineData: { mimeType: front.mediaType, data: front.data.toString("base64") } };
  const rest = await Promise.all(VIEWS.slice(1).map((v) => oneView(photo, frontPart, v)));
  return [front, ...rest];
}
