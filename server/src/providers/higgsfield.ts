/**
 * Higgsfield（https://higgsfield.ai）で「全身の子犬の絵」と「立体化（GLB）」を作る方式。
 *
 * 公式 SDK（github.com/higgsfield-ai/higgsfield-js）で確かめたこと：
 *   - 入口は https://api.higgsfield.ai、認証は Authorization: Key <KEY_ID>:<KEY_SECRET>（キーは Higgsfield Cloud で発行）
 *   - POST /<エンドポイント> に入力をそのまま JSON で送る → request_id → GET /requests/<id>/status を待つ
 *   - 状態は queued / in_progress / completed / failed / nsfw（failed と nsfw はクレジットが戻る）
 *   - 写真は POST /files/generate-upload-url → upload_url に PUT → public_url を渡す
 *
 * 確かめられていないこと（この開発環境からは higgsfield.ai の資料を読めない）：
 *   - 3D（Image to 3D など）がこの API キーで呼べるか、エンドポイント名と入力の項目名
 *   - 1回あたりのクレジット数（API はサブスクとは別の前払い残高という情報あり）
 * そのため、エンドポイント名と項目名は環境変数で渡し、HIGGSFIELD_CONFIRMED=1 にするまで本物は呼ばない。
 * キーはサーバーの秘密の環境変数にだけ置く（リポジトリやログに書かない。ここでもキーは出さない）。
 *
 * 環境変数：
 *   HF_CREDENTIALS="<KEY_ID>:<KEY_SECRET>"（または HF_API_KEY と HF_API_SECRET）
 *   HIGGSFIELD_CONFIRMED=1
 *   HF_IMAGE_ENDPOINT   全身の絵を作るエンドポイント（写真を参照して絵を作るモデル）
 *   HF_IMAGE_FIELD      写真の URL を入れる項目名（既定 image_url。末尾に [] で配列。例 input_images[]）
 *   HF_IMAGE_PARAMS     追加の入力（JSON）
 *   HF_3D_ENDPOINT      立体化のエンドポイント
 *   HF_3D_FIELD         絵の URL を入れる項目名（既定 image_url）
 *   HF_3D_PARAMS        追加の入力（JSON。既定は下の DEFAULT_3D_PARAMS）
 *   HF_BASE_URL         試験用に入口を差し替える
 */
import { HttpError } from "../http.js";

const BASE = () => (process.env.HF_BASE_URL ?? "https://api.higgsfield.ai").replace(/\/$/, "");
const TIMEOUT_MS = () => Number(process.env.HF_TIMEOUT_MS ?? 15 * 60_000);
const POLL_MS = () => Number(process.env.HF_POLL_MS ?? 4000);

/** 立体化の既定（Higgsfield のカタログの image_to_3d の項目。骨は自前の rig.py で入れるので頼まない） */
export const DEFAULT_3D_PARAMS = { should_texture: true, enable_pbr: false, should_remesh: true, target_polycount: 30000, topology: "triangle", symmetry_mode: "auto", enable_safety_checker: true };

/** 全身の子犬の絵の頼み方（写真の毛色と模様はそのまま、立体化しやすい姿勢と背景） */
export const PUPPY_PROMPT =
  "Using the dog in the reference photo, create one image of the same dog as a cute young puppy. " +
  "Keep its exact coat colors, markings, ear shape and fur type. Full body visible from nose to tail, all four legs visible, " +
  "standing on all fours, three-quarter side view, centered, soft even lighting, plain light gray background, no shadow, " +
  "no people, no collar, no clothes, no text.";

function credentials(): string {
  const both = process.env.HF_CREDENTIALS;
  if (both && both.includes(":")) return both;
  const id = process.env.HF_API_KEY;
  const secret = process.env.HF_API_SECRET;
  if (id && secret) return `${id}:${secret}`;
  throw new Error("Higgsfield のキー（HF_CREDENTIALS）が設定されていません");
}

function ensureReady(endpointVar: "HF_IMAGE_ENDPOINT" | "HF_3D_ENDPOINT"): string {
  const auth = credentials();
  if (process.env.HIGGSFIELD_CONFIRMED !== "1") throw new Error("Higgsfield のエンドポイントと料金を確かめるまで呼びません（HIGGSFIELD_CONFIRMED=1 で有効）");
  const endpoint = process.env[endpointVar];
  if (!endpoint) throw new Error(`${endpointVar} が設定されていません`);
  return auth;
}

const sleep = (ms: number, signal: AbortSignal) =>
  new Promise<void>((done, fail) => {
    const t = setTimeout(done, ms);
    signal.addEventListener("abort", () => (clearTimeout(t), fail(new Error("aborted"))), { once: true });
  });

async function call<T>(auth: string, method: string, pathname: string, signal: AbortSignal, body?: unknown): Promise<T> {
  const r = await fetch(`${BASE()}${pathname}`, {
    method,
    signal,
    headers: { Authorization: `Key ${auth}`, "Content-Type": "application/json", Accept: "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (r.status === 402) throw new Error("Higgsfield の残高が足りません");
  if (!r.ok) throw new Error(`Higgsfield ${method} ${pathname.split("?")[0]} が失敗しました（HTTP ${r.status}）`);
  return (await r.json()) as T;
}

/** 写真を Higgsfield に預けて、モデルに渡せる URL を得る */
export async function upload(auth: string, data: Buffer, contentType: string, signal: AbortSignal): Promise<string> {
  const link = await call<{ upload_url?: string; public_url?: string }>(auth, "POST", "/files/generate-upload-url", signal, { content_type: contentType });
  if (!link.upload_url || !link.public_url) throw new Error("Higgsfield の預け先を受け取れませんでした");
  const put = await fetch(link.upload_url, { method: "PUT", signal, headers: { "Content-Type": contentType }, body: new Uint8Array(data) });
  if (!put.ok) throw new Error(`Higgsfield へ写真を預けられませんでした（HTTP ${put.status}）`);
  return link.public_url;
}

type Status = { status?: string; request_id?: string; [k: string]: unknown };

/** 受け付けてから終わるまで待つ。nsfw は写真の問題として利用者に返す（クレジットは Higgsfield 側で戻る） */
export async function runRequest(auth: string, endpoint: string, input: Record<string, unknown>, signal: AbortSignal, onProgress?: (p: number) => void): Promise<Status> {
  const ep = endpoint.startsWith("/") ? endpoint : `/${endpoint}`;
  let res = await call<Status>(auth, "POST", ep, signal, input);
  const id = res.request_id;
  const deadline = Date.now() + TIMEOUT_MS();
  let tick = 0;
  while (res.status !== "completed") {
    if (res.status === "nsfw") throw new HttpError(422, "この写真では作れませんでした。犬だけが写った別の写真でお試しください");
    if (res.status === "failed" || res.status === "canceled" || res.status === "cancelled") throw new Error(`Higgsfield で作れませんでした（${res.status}）`);
    if (!id) throw new Error("Higgsfield の受付番号を読めませんでした");
    if (Date.now() > deadline) throw new Error("Higgsfield の処理が時間内に終わりませんでした");
    await sleep(POLL_MS(), signal);
    onProgress?.(Math.min(0.9, ++tick / 60));
    res = await call<Status>(auth, "GET", `/requests/${encodeURIComponent(id)}/status`, signal);
  }
  return res;
}

/** 返り値の中から、できあがったものの URL を探す（3D の返り値の形は未確認のため、広めに探す） */
export function findUrl(value: unknown, want: "image" | "glb"): string | null {
  const urls: { key: string; url: string }[] = [];
  const walk = (v: unknown, key: string) => {
    if (typeof v === "string") {
      if (/^https?:\/\//.test(v)) urls.push({ key, url: v });
    } else if (Array.isArray(v)) v.forEach((x) => walk(x, key));
    else if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) if (!/status_url|cancel_url/.test(k)) walk(x, `${key}.${k}`);
  };
  walk(value, "");
  if (want === "glb") return (urls.find((u) => /\.glb(\?|$)/i.test(u.url)) ?? urls.find((u) => /glb|model|mesh/i.test(u.key)))?.url ?? null;
  return (urls.find((u) => /images?/i.test(u.key)) ?? urls.find((u) => /\.(png|jpe?g|webp)(\?|$)/i.test(u.url)))?.url ?? null;
}

function params(name: "HF_IMAGE_PARAMS" | "HF_3D_PARAMS", fallback: Record<string, unknown>): Record<string, unknown> {
  const raw = process.env[name];
  if (!raw) return { ...fallback };
  try {
    return JSON.parse(raw) as Record<string, unknown>;
  } catch {
    throw new Error(`${name} が JSON として読めません`);
  }
}

/** 項目名に URL を入れる（末尾 [] なら配列） */
function withImage(input: Record<string, unknown>, field: string, url: string) {
  return field.endsWith("[]") ? { ...input, [field.slice(0, -2)]: [url] } : { ...input, [field]: url };
}

async function download(url: string, signal: AbortSignal, what: string): Promise<Buffer> {
  const r = await fetch(url, { signal });
  if (!r.ok) throw new Error(`Higgsfield の${what}を受け取れませんでした（HTTP ${r.status}）`);
  return Buffer.from(await r.arrayBuffer());
}

/** 写真 → 全身の子犬の絵（URL と中身） */
export async function higgsfieldImage(input: { photo: Buffer; mediaType: string; signal: AbortSignal }): Promise<{ url: string; data: Buffer; mediaType: string }> {
  const auth = ensureReady("HF_IMAGE_ENDPOINT");
  const ref = await upload(auth, input.photo, input.mediaType, input.signal);
  const body = withImage({ prompt: PUPPY_PROMPT, ...params("HF_IMAGE_PARAMS", {}) }, process.env.HF_IMAGE_FIELD ?? "image_url", ref);
  const done = await runRequest(auth, process.env.HF_IMAGE_ENDPOINT!, body, input.signal);
  const url = findUrl(done, "image");
  if (!url) throw new Error("Higgsfield の絵の URL を読めませんでした");
  const data = await download(url, input.signal, "絵");
  const mediaType = /\.png(\?|$)/i.test(url) ? "image/png" : /\.webp(\?|$)/i.test(url) ? "image/webp" : "image/jpeg";
  return { url, data, mediaType };
}

/** 絵（または写真）→ 骨のない GLB */
export async function higgsfieldModel(input: { photo: Buffer; mediaType: string; imageUrl?: string; signal: AbortSignal; onProgress: (p: number) => void }): Promise<Buffer> {
  const auth = ensureReady("HF_3D_ENDPOINT");
  const ref = input.imageUrl ?? (await upload(auth, input.photo, input.mediaType, input.signal));
  const body = withImage(params("HF_3D_PARAMS", DEFAULT_3D_PARAMS), process.env.HF_3D_FIELD ?? "image_url", ref);
  const done = await runRequest(auth, process.env.HF_3D_ENDPOINT!, body, input.signal, input.onProgress);
  const url = findUrl(done, "glb");
  if (!url) throw new Error("Higgsfield の3Dモデルの URL を読めませんでした");
  const glb = await download(url, input.signal, "3Dモデル");
  // GLB は先頭が "glTF"
  if (glb.subarray(0, 4).toString("latin1") !== "glTF") throw new Error("Higgsfield から GLB 以外が返りました");
  input.onProgress(1);
  return glb;
}
