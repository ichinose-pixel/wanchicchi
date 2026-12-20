/**
 * サーバーの「写真から3Dモデル」の流れを、無料の試験用の方式（mock）で端から端まで動かす。
 * server/node_modules がないとき（サーバーの依存を入れていない環境）は飛ばす。
 */
import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, before, test } from "node:test";

const root = path.resolve(import.meta.dirname, "..");
const ready = existsSync(path.join(root, "server/node_modules/@google/genai"));
const PORT = 18000 + Math.floor(Math.random() * 1000);
const url = `http://127.0.0.1:${PORT}`;
const PORT2 = PORT + 1;
const url2 = `http://127.0.0.1:${PORT2}`;
const procs: ChildProcess[] = [];
let dir = "";
// 1x1 の JPEG
const JPEG = "/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=";

async function start(port: number, extra: Record<string, string>) {
  const env: NodeJS.ProcessEnv = { ...process.env, PORT: String(port), DATA_DIR: path.join(dir, String(port)), MOCK_STEP_MS: "100", ANALYZE_PROVIDER: "mock", MODEL_PROVIDER: "mock", RIG_PROVIDER: "mock", ...extra };
  delete env.GEMINI_API_KEY;
  delete env.MESHY_API_KEY;
  procs.push(spawn(path.join(root, "node_modules/.bin/tsx"), ["src/index.ts"], { cwd: path.join(root, "server"), env, stdio: "ignore" }));
  for (let i = 0; i < 150; i++) {
    if (await fetch(`http://127.0.0.1:${port}/health`).then((r) => r.ok, () => false)) return;
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error("server did not start");
}

before(async () => {
  if (!ready) return;
  dir = mkdtempSync(path.join(tmpdir(), "wan-srv-"));
  await Promise.all([start(PORT, { ATTEST_MODE: "off" }), start(PORT2, { ATTEST_MODE: "ios" })]);
});

after(() => {
  for (const p of procs) p.kill();
  if (dir) rmSync(dir, { recursive: true, force: true });
});

const post = (body: object) => fetch(`${url}/generate`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

test("同意がないと受け付けない／同意があれば作って、GLB を受け取れる", { skip: !ready && "server/node_modules がない" }, async () => {
  assert.equal((await post({ imageBase64: JPEG, mediaType: "image/jpeg", base: "poodle" })).status, 400);
  const r = await post({ imageBase64: JPEG, mediaType: "image/jpeg", base: "poodle", consent: true });
  assert.equal(r.status, 202);
  const { jobId } = (await r.json()) as { jobId: string };
  assert.match(jobId, /^[a-f0-9]{32}$/);
  let job: { status: string; step: string | null } = { status: "queued", step: null };
  for (let i = 0; i < 100 && job.status !== "done" && job.status !== "failed"; i++) {
    await new Promise((res) => setTimeout(res, 100));
    job = (await (await fetch(`${url}/jobs/${jobId}`)).json()) as typeof job;
  }
  assert.equal(job.status, "done");
  const glb = await fetch(`${url}/jobs/${jobId}/model.glb`);
  assert.equal(glb.status, 200);
  const bytes = new Uint8Array(await glb.arrayBuffer());
  assert.equal(new TextDecoder().decode(bytes.slice(0, 4)), "glTF");
  // 写真は立体化のあと消えている
  assert.equal(existsSync(path.join(dir, String(PORT), "jobs", jobId, "photo")), false);
});

test("知らない受付番号は 404。回数の上限は置かない（1回ごとの課金の前提）", { skip: !ready && "server/node_modules がない" }, async () => {
  assert.equal((await fetch(`${url}/jobs/deadbeef`)).status, 404);
  assert.equal((await fetch(`${url}/jobs/${"0".repeat(32)}/model.glb`)).status, 404);
  for (let i = 0; i < 5; i++) assert.equal((await post({ imageBase64: JPEG, mediaType: "image/jpeg", consent: true })).status, 202);
});

test("写真の読み取りも同意が必要", { skip: !ready && "server/node_modules がない" }, async () => {
  const an = (body: object) => fetch(`${url}/analyze`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  assert.equal((await an({ imageBase64: JPEG, mediaType: "image/jpeg" })).status, 400);
  const r = await an({ imageBase64: JPEG, mediaType: "image/jpeg", consent: true });
  assert.equal(r.status, 200);
  const t = ((await r.json()) as { traits: { isDog: boolean; hasPerson: boolean; inappropriate: boolean } }).traits;
  assert.deepEqual([t.isDog, t.hasPerson, t.inappropriate], [true, false, false]);
});

test("ATTEST_MODE=ios：本物のアプリの署名がない要求は断る", { skip: !ready && "server/node_modules がない" }, async () => {
  const health = (await (await fetch(`${url2}/health`)).json()) as { attest: string; billing: string };
  assert.deepEqual([health.attest, health.billing], ["ios", "off"]);
  const gen = await fetch(`${url2}/generate`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ imageBase64: JPEG, mediaType: "image/jpeg", consent: true }) });
  assert.equal(gen.status, 401);
  assert.equal(((await gen.json()) as { error: string }).error, "attest_required");
  // 使い捨ての文字列なし・にせの証明は登録できない
  const reg = (body: object) => fetch(`${url2}/attest/register`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  assert.equal((await reg({ keyId: "a", attestation: "AAAA", challenge: "nope" })).status, 401);
  const { challenge, mode } = (await (await fetch(`${url2}/attest/challenge`, { method: "POST" })).json()) as { challenge: string; mode: string };
  assert.equal(mode, "ios");
  const bad = await reg({ keyId: "a", attestation: Buffer.from("not cbor").toString("base64"), challenge });
  assert.equal(bad.status, 401);
  assert.equal(((await bad.json()) as { error: string }).error, "attest_invalid");
  // 同じ使い捨ての文字列は2回使えない
  assert.equal((await reg({ keyId: "a", attestation: "AAAA", challenge })).status, 401);
  // 知らない鍵の署名は断る
  const c2 = ((await (await fetch(`${url2}/attest/challenge`, { method: "POST" })).json()) as { challenge: string }).challenge;
  const unk = await fetch(`${url2}/generate`, { method: "POST", headers: { "Content-Type": "application/json", "X-Wan-Key": "zzz", "X-Wan-Assertion": "AAAA", "X-Wan-Challenge": c2 }, body: "{}" });
  assert.equal(((await unk.json()) as { error: string }).error, "attest_unknown");
});
