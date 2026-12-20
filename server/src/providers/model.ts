/**
 * 「4方向の子犬の絵」と「立体化（絵 → 骨のない3Dモデル）」の方式。
 *
 * IMAGE_PROVIDER
 * - passthrough（既定）：写真1枚をそのまま立体化に回す。無料
 * - gemini：Google の画像モデルで、写真から4方向（正面・左・後ろ・右）の子犬の絵を作る（有料。providers/google.ts）
 *
 * MODEL_PROVIDER
 * - mock（既定）：もとにする犬種のモデル（assets/models/<犬種>.glb）をそのまま返す。無料・通信なし。流れの確認用
 * - meshy：Meshy の Multi-Image to 3D API（有料・クレジット消費）
 */
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { geminiViews } from "./google.js";

export type View = { data: Buffer; mediaType: string };
export type ToImage = (input: { photo: Buffer; mediaType: string; signal: AbortSignal }) => Promise<View[]>;
export type ToModel = (input: { views: View[]; base: string; signal: AbortSignal; onProgress: (p: number) => void }) => Promise<Buffer>;

const here = path.dirname(fileURLToPath(import.meta.url));
/** 試験用のモデルの置き場（リポジトリの assets/models） */
const MODELS_DIR = process.env.MOCK_MODELS_DIR ?? path.resolve(here, "../../../assets/models");
const BASES = ["shiba", "poodle", "dachshund"];
const sleep = (ms: number, signal: AbortSignal) =>
  new Promise<void>((done, fail) => {
    const t = setTimeout(done, ms);
    signal.addEventListener("abort", () => (clearTimeout(t), fail(new Error("aborted"))), { once: true });
  });

export const passthroughImage: ToImage = async ({ photo, mediaType }) => [{ data: photo, mediaType }];

export function imageProvider(): { name: string; run: ToImage; paid: boolean } {
  const name = process.env.IMAGE_PROVIDER ?? "passthrough";
  if (name === "gemini") return { name, run: geminiViews, paid: true };
  return { name: "passthrough", run: passthroughImage, paid: false };
}

export const mockModel: ToModel = async ({ base, signal, onProgress }) => {
  const step = Number(process.env.MOCK_STEP_MS ?? 1500);
  for (let i = 1; i <= 4; i++) {
    await sleep(step / 4, signal);
    onProgress(i / 4);
  }
  return readFile(path.join(MODELS_DIR, `${BASES.includes(base) ? base : "shiba"}.glb`));
};

/**
 * Meshy の Multi-Image to 3D。
 * 項目名・返り値・料金は Meshy 公式の MCP サーバー（github.com/meshy-dev/meshy-mcp-server）のコードと説明で確かめた：
 *   作成 POST https://api.meshy.ai/openapi/v1/multi-image-to-3d（Authorization: Bearer <キー>）→ { result: 受付番号 }
 *   image_urls は1〜4枚（URL か data URI。1枚目が正面）
 *   取得 GET .../multi-image-to-3d/<受付番号> → status（PENDING / IN_PROGRESS / SUCCEEDED / FAILED / CANCELED）・progress・model_urls.glb
 *   料金：模様付き（2K/4K）で 30 クレジット、形だけなら 20（2026-10 時点の Meshy の料金表と同じ、と記載）
 * 作成の呼び出しが時間切れ・通信エラーでも、Meshy 側では作られて料金がかかっていることがある。作り直しはしない（失敗として利用者のクレジットを戻す）。
 * キーはサーバーの秘密の環境変数 MESHY_API_KEY にだけ置く（リポジトリやログに書かない）。
 */
export const MESHY_PARAMS = { ai_model: "latest", should_texture: true, enable_pbr: false, should_remesh: true, topology: "triangle", target_polycount: 30000, target_formats: ["glb"] };

export const meshyModel: ToModel = async ({ views, signal, onProgress }) => {
  const key = process.env.MESHY_API_KEY;
  if (!key) throw new Error("MESHY_API_KEY が設定されていません");
  const api = `${(process.env.MESHY_API_HOST ?? "https://api.meshy.ai").replace(/\/$/, "")}/openapi/v1/multi-image-to-3d`;
  const headers = { Authorization: `Bearer ${key}`, "Content-Type": "application/json" };
  const image_urls = views.slice(0, 4).map((v) => `data:${v.mediaType};base64,${v.data.toString("base64")}`);
  const created = await fetch(api, { method: "POST", headers, signal, body: JSON.stringify({ ...MESHY_PARAMS, image_urls }) });
  if (created.status === 402) throw new Error("Meshy のクレジットが足りません");
  if (!created.ok) throw new Error(`Meshy の受け付けに失敗しました（HTTP ${created.status}）`);
  const id = ((await created.json()) as { result?: string }).result;
  if (!id) throw new Error("Meshy の受付番号を読めませんでした");
  const poll = Number(process.env.MESHY_POLL_MS ?? 5000);
  const deadline = Date.now() + 15 * 60_000;
  while (Date.now() < deadline) {
    await sleep(poll, signal);
    const r = await fetch(`${api}/${encodeURIComponent(id)}`, { headers, signal });
    if (!r.ok) continue;
    const t = (await r.json()) as { status?: string; progress?: number; model_urls?: { glb?: string } };
    if (typeof t.progress === "number") onProgress(t.progress / 100);
    if (t.status === "SUCCEEDED" && t.model_urls?.glb) {
      const glb = await fetch(t.model_urls.glb, { signal });
      if (!glb.ok) throw new Error(`Meshy のモデルを受け取れませんでした（HTTP ${glb.status}）`);
      const buf = Buffer.from(await glb.arrayBuffer());
      if (buf.subarray(0, 4).toString("latin1") !== "glTF") throw new Error("Meshy から GLB 以外が返りました");
      return buf;
    }
    if (t.status === "FAILED" || t.status === "CANCELED") throw new Error("Meshy で3Dモデルを作れませんでした");
  }
  throw new Error("Meshy の処理が時間内に終わりませんでした");
};

export function modelProvider(): { name: string; run: ToModel; paid: boolean } {
  const name = process.env.MODEL_PROVIDER ?? "mock";
  if (name === "meshy") return { name, run: meshyModel, paid: true };
  return { name: "mock", run: mockModel, paid: false };
}
