/**
 * 立体化（写真 → 骨のない3Dモデル）の方式。MODEL_PROVIDER で選ぶ。
 * - mock（既定）：もとにする犬種のモデル（assets/models/<犬種>.glb）をそのまま返す。無料・通信なし。流れの確認用
 * - meshy：Meshy の Image to 3D API（有料・クレジット消費）。下の注意を必ず読むこと
 * - higgsfield：Higgsfield の立体化（有料・クレジット消費）。providers/higgsfield.ts の注意を必ず読むこと
 */
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { higgsfieldImage, higgsfieldModel } from "./higgsfield.js";

export type ToModel = (input: { photo: Buffer; mediaType: string; imageUrl?: string; base: string; signal: AbortSignal; onProgress: (p: number) => void }) => Promise<Buffer>;

const here = path.dirname(fileURLToPath(import.meta.url));
/** 試験用のモデルの置き場（リポジトリの assets/models） */
const MODELS_DIR = process.env.MOCK_MODELS_DIR ?? path.resolve(here, "../../../assets/models");
const BASES = ["shiba", "poodle", "dachshund"];
const sleep = (ms: number, signal: AbortSignal) =>
  new Promise<void>((done, fail) => {
    const t = setTimeout(done, ms);
    signal.addEventListener("abort", () => (clearTimeout(t), fail(new Error("aborted"))), { once: true });
  });

export const mockModel: ToModel = async ({ base, signal, onProgress }) => {
  const step = Number(process.env.MOCK_STEP_MS ?? 1500);
  for (let i = 1; i <= 4; i++) {
    await sleep(step / 4, signal);
    onProgress(i / 4);
  }
  return readFile(path.join(MODELS_DIR, `${BASES.includes(base) ? base : "shiba"}.glb`));
};

/**
 * Meshy の Image to 3D（未検証）。
 *
 * 注意：この開発環境からは Meshy の資料（docs.meshy.ai）を読めなかったため、項目名・料金・返り値は確かめていない。
 * 本物を初めて呼ぶ前に、資料で次を確かめてから MESHY_CONFIRMED=1 にする（それまでは呼ばずに止まる）：
 *   作成 POST https://api.meshy.ai/openapi/v1/image-to-3d（Authorization: Bearer <キー>）の項目名、
 *   image_url に data URI を渡せるか、取得 GET .../image-to-3d/<id> の status と model_urls.glb、1回のクレジット数。
 * キーはサーバーの秘密の環境変数 MESHY_API_KEY にだけ置く（リポジトリやログに書かない）。
 */
export const meshyModel: ToModel = async ({ photo, mediaType, signal, onProgress }) => {
  const key = process.env.MESHY_API_KEY;
  if (!key) throw new Error("MESHY_API_KEY が設定されていません");
  if (process.env.MESHY_CONFIRMED !== "1") throw new Error("Meshy の項目名を資料で確かめるまで呼びません（MESHY_CONFIRMED=1 で有効）");
  const api = "https://api.meshy.ai/openapi/v1/image-to-3d";
  const headers = { Authorization: `Bearer ${key}`, "Content-Type": "application/json" };
  const created = await fetch(api, {
    method: "POST",
    headers,
    signal,
    body: JSON.stringify({ image_url: `data:${mediaType};base64,${photo.toString("base64")}`, should_texture: true, enable_pbr: false, should_remesh: true, target_polycount: 30000 }),
  });
  if (!created.ok) throw new Error(`Meshy の受け付けに失敗しました（HTTP ${created.status}）`);
  const id = ((await created.json()) as { result?: string }).result;
  if (!id) throw new Error("Meshy の受付番号を読めませんでした");
  const deadline = Date.now() + 15 * 60_000;
  while (Date.now() < deadline) {
    await sleep(5000, signal);
    const r = await fetch(`${api}/${id}`, { headers, signal });
    if (!r.ok) continue;
    const t = (await r.json()) as { status?: string; progress?: number; model_urls?: { glb?: string } };
    if (typeof t.progress === "number") onProgress(t.progress / 100);
    if (t.status === "SUCCEEDED" && t.model_urls?.glb) {
      const glb = await fetch(t.model_urls.glb, { signal });
      if (!glb.ok) throw new Error(`Meshy のモデルを受け取れませんでした（HTTP ${glb.status}）`);
      return Buffer.from(await glb.arrayBuffer());
    }
    if (t.status === "FAILED" || t.status === "CANCELED") throw new Error("Meshy で3Dモデルを作れませんでした");
  }
  throw new Error("Meshy の処理が時間内に終わりませんでした");
};

export function modelProvider(): { name: string; run: ToModel; paid: boolean } {
  const name = process.env.MODEL_PROVIDER ?? "mock";
  if (name === "meshy") return { name, run: meshyModel, paid: true };
  if (name === "higgsfield") return { name, run: higgsfieldModel, paid: true };
  return { name: "mock", run: mockModel, paid: false };
}

/**
 * 全身の子犬の絵の方式。IMAGE_PROVIDER で選ぶ。
 * - passthrough（既定）：写真をそのまま立体化に回す。無料
 * - higgsfield：写真を参照して、立体化しやすい全身の子犬の絵を作る（有料）
 */
export type ToImage = (input: { photo: Buffer; mediaType: string; signal: AbortSignal }) => Promise<{ data: Buffer; mediaType: string; url?: string }>;

export const passthroughImage: ToImage = async ({ photo, mediaType }) => ({ data: photo, mediaType });

export function imageProvider(): { name: string; run: ToImage; paid: boolean } {
  const name = process.env.IMAGE_PROVIDER ?? "passthrough";
  if (name === "higgsfield") return { name, run: higgsfieldImage, paid: true };
  return { name: "passthrough", run: passthroughImage, paid: false };
}
