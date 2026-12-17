import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { DogTraitsSchema } from "./traits.js";

// 認証は環境変数 ANTHROPIC_API_KEY（またはローカルなら `ant auth login`）から自動取得
const client = new Anthropic();
const PORT = Number(process.env.PORT ?? 8787);
const MAX_BODY = 8 * 1024 * 1024; // 8MB（アプリ側で縮小してから送る）
const MEDIA_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"] as const;
type MediaType = (typeof MEDIA_TYPES)[number];

const PROMPT = `あなたは犬の見た目をイラスト用の特徴に落とし込む専門家です。
この写真の犬を「子犬の頃の姿」としてイラストで再現するため、見た目の特徴を読み取ってください。
- 写真の犬が成犬でも、子犬時代に同じだったはずの毛色・模様・耳・顔立ちを答えてください。
- 色は照明の影響を差し引いた実際の毛色を #RRGGBB で。
- 犬が写っていない場合は isDog=false にし、他の項目は柴犬風の標準的な値で埋めてください。`;

async function analyze(imageBase64: string, mediaType: MediaType) {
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

class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

function readBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks: Buffer[] = [];
    req.on("data", (c: Buffer) => {
      size += c.length;
      if (size > MAX_BODY) {
        reject(new HttpError(413, "画像が大きすぎます"));
        req.destroy();
      } else chunks.push(c);
    });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

function send(res: ServerResponse, status: number, body: unknown) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": process.env.CORS_ORIGIN ?? "*",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
  });
  res.end(JSON.stringify(body));
}

createServer(async (req, res) => {
  if (req.method === "OPTIONS") return send(res, 204, null);
  if (req.method === "GET" && req.url === "/health") return send(res, 200, { ok: true });
  if (req.method !== "POST" || req.url !== "/analyze") return send(res, 404, { error: "not found" });
  try {
    const body = JSON.parse(await readBody(req)) as { imageBase64?: unknown; mediaType?: unknown };
    const mediaType = (MEDIA_TYPES as readonly unknown[]).includes(body.mediaType) ? (body.mediaType as MediaType) : null;
    if (typeof body.imageBase64 !== "string" || !body.imageBase64 || !mediaType) {
      throw new HttpError(400, "imageBase64 と mediaType を指定してください");
    }
    send(res, 200, { traits: await analyze(body.imageBase64, mediaType) });
  } catch (e) {
    if (e instanceof HttpError) return send(res, e.status, { error: e.message });
    if (e instanceof SyntaxError) return send(res, 400, { error: "JSON が不正です" });
    if (e instanceof Anthropic.RateLimitError) return send(res, 429, { error: "混み合っています。少し待ってからお試しください" });
    if (e instanceof Anthropic.APIError) {
      console.error("Claude API error", e.status, e.message);
      return send(res, 502, { error: "解析サービスでエラーが発生しました" });
    }
    console.error(e);
    send(res, 500, { error: "サーバーエラー" });
  }
}).listen(PORT, () => console.log(`wanchicchi analyze server: http://localhost:${PORT}`));
