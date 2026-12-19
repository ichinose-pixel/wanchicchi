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
const ready = existsSync(path.join(root, "server/node_modules/@anthropic-ai/sdk"));
const PORT = 18000 + Math.floor(Math.random() * 1000);
const url = `http://127.0.0.1:${PORT}`;
let proc: ChildProcess | null = null;
let dir = "";
// 1x1 の JPEG
const JPEG = "/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=";

before(async () => {
  if (!ready) return;
  dir = mkdtempSync(path.join(tmpdir(), "wan-srv-"));
  const env: NodeJS.ProcessEnv = { ...process.env, PORT: String(PORT), DATA_DIR: dir, MOCK_STEP_MS: "100", ANALYZE_PROVIDER: "mock", MODEL_PROVIDER: "mock", RIG_PROVIDER: "mock", DAILY_PER_IP: "2" };
  delete env.ANTHROPIC_API_KEY;
  proc = spawn(path.join(root, "node_modules/.bin/tsx"), ["src/index.ts"], { cwd: path.join(root, "server"), env, stdio: "ignore" });
  for (let i = 0; i < 100; i++) {
    if (await fetch(`${url}/health`).then((r) => r.ok, () => false)) return;
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error("server did not start");
});

after(() => {
  proc?.kill();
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
  assert.equal(existsSync(path.join(dir, "jobs", jobId, "photo")), false);
});

test("知らない受付番号は 404、1日の上限をこえると 429", { skip: !ready && "server/node_modules がない" }, async () => {
  assert.equal((await fetch(`${url}/jobs/deadbeef`)).status, 404);
  assert.equal((await fetch(`${url}/jobs/${"0".repeat(32)}/model.glb`)).status, 404);
  // DAILY_PER_IP=2：上のテストで1件使っている
  assert.equal((await post({ imageBase64: JPEG, mediaType: "image/jpeg", consent: true })).status, 202);
  assert.equal((await post({ imageBase64: JPEG, mediaType: "image/jpeg", consent: true })).status, 429);
});
