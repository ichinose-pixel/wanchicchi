/**
 * Google（Gemini）と Meshy の方式を、にせの相手で動かす。本物の API には一切つながない。
 * Gemini は SDK の client を差し替え、Meshy はこの試験の中で立てる HTTP サーバーを相手にする。
 */
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { createServer, type Server } from "node:http";
import path from "node:path";
import { after, before, beforeEach, test } from "node:test";

const ready = existsSync(path.resolve(import.meta.dirname, "../server/node_modules/@google/genai"));
const skip = !ready && "server/node_modules がない";

// ---- Gemini（にせの client）
type Call = { model: string; parts: { text?: string; inlineData?: { mimeType: string; data: string } }[]; config: Record<string, unknown> };
const calls: Call[] = [];
let geminiReply: (c: Call) => unknown = () => ({});
const fakeClient = {
  models: {
    generateContent: async (req: { model: string; contents: { parts: Call["parts"] }[]; config: Record<string, unknown> }) => {
      const c = { model: req.model, parts: req.contents[0].parts, config: req.config };
      calls.push(c);
      return geminiReply(c);
    },
  },
};
const TRAITS = { isDog: true, hasPerson: false, inappropriate: false, breedGuess: "柴犬", coatBase: "#C8742E", coatAccent: "#F6EBD9", coatThird: "#F6EBD9", pattern: "chest", earType: "erect", muzzle: "medium", fur: "fluffy", tail: "curled", eyeColor: "#3A2618", noseColor: "#1E1A1A", sizeClass: "small", charmPoint: "くるんとしたしっぽ" };

// ---- Meshy（にせのサーバー）
let srv: Server;
let base = "";
const meshySeen: { method: string; path: string; auth?: string; body: unknown }[] = [];
let meshyMode: "ok" | "failed" | "notglb" = "ok";
const GLB = Buffer.concat([Buffer.from("glTF"), Buffer.alloc(16)]);

before(async () => {
  if (!ready) return;
  srv = createServer(async (req, res) => {
    const chunks: Buffer[] = [];
    for await (const c of req) chunks.push(c as Buffer);
    const raw = Buffer.concat(chunks).toString();
    const p = req.url ?? "";
    meshySeen.push({ method: req.method ?? "", path: p, auth: req.headers.authorization, body: raw ? JSON.parse(raw) : null });
    const json = (o: unknown) => (res.writeHead(200, { "Content-Type": "application/json" }), res.end(JSON.stringify(o)));
    if (req.method === "POST" && p === "/openapi/v1/multi-image-to-3d") return json({ result: "task-1" });
    if (p === "/openapi/v1/multi-image-to-3d/task-1")
      return json(meshyMode === "failed" ? { status: "FAILED", progress: 0 } : { status: "SUCCEEDED", progress: 100, model_urls: { glb: `${base}/out/dog.glb` } });
    if (p === "/out/dog.glb") return res.writeHead(200).end(meshyMode === "notglb" ? Buffer.from("<html>") : GLB);
    res.writeHead(404).end();
  });
  await new Promise<void>((r) => srv.listen(0, "127.0.0.1", r));
  const a = srv.address();
  base = `http://127.0.0.1:${typeof a === "object" && a ? a.port : 0}`;
  Object.assign(process.env, { MESHY_API_HOST: base, MESHY_API_KEY: "test-meshy-key", MESHY_POLL_MS: "5" });
  const g = await import("../server/src/providers/google.js");
  g.setClientForTest(fakeClient);
});
after(() => srv?.close());
beforeEach(() => {
  calls.length = 0;
  meshySeen.length = 0;
  meshyMode = "ok";
});

const signal = () => new AbortController().signal;

test("Gemini の読み取り：写真と文を送り、決まった形の JSON を返させる／ブロックは 422", { skip }, async () => {
  const { geminiAnalyze } = await import("../server/src/providers/google.js");
  geminiReply = () => ({ text: JSON.stringify(TRAITS) });
  const t = await geminiAnalyze("AAAA", "image/jpeg");
  assert.equal(t.coatBase, "#C8742E");
  assert.equal(calls[0].parts[0].inlineData?.mimeType, "image/jpeg");
  assert.equal(calls[0].config.responseMimeType, "application/json");
  assert.ok(calls[0].config.responseJsonSchema);
  geminiReply = () => ({ promptFeedback: { blockReason: "SAFETY" } });
  await assert.rejects(geminiAnalyze("AAAA", "image/jpeg"), (e: { status?: number }) => e.status === 422);
  geminiReply = () => ({ text: JSON.stringify({ isDog: true }) });
  await assert.rejects(geminiAnalyze("AAAA", "image/jpeg"), (e: { status?: number }) => e.status === 502);
});

test("Gemini の絵：正面を先に作り、残り3方向は正面も参照する／安全で止まったら 422", { skip }, async () => {
  const { geminiViews } = await import("../server/src/providers/google.js");
  let n = 0;
  geminiReply = () => ({ candidates: [{ content: { parts: [{ inlineData: { mimeType: "image/png", data: Buffer.from(`view${n++}`).toString("base64") } }] } }] });
  const views = await geminiViews({ photo: Buffer.from("photo"), mediaType: "image/jpeg", signal: signal() });
  assert.equal(views.length, 4);
  assert.equal(views[0].data.toString(), "view0");
  assert.equal(calls[0].parts.length, 2); // 写真＋文
  assert.match(calls[0].parts[1].text ?? "", /front view/);
  for (const c of calls.slice(1)) {
    assert.equal(c.parts.length, 3); // 写真＋正面＋文
    assert.equal(Buffer.from(c.parts[1].inlineData!.data, "base64").toString(), "view0");
  }
  assert.deepEqual(calls[0].config.responseModalities, ["IMAGE"]);
  geminiReply = () => ({ candidates: [{ finishReason: "IMAGE_SAFETY", content: { parts: [] } }] });
  await assert.rejects(geminiViews({ photo: Buffer.from("p"), mediaType: "image/jpeg", signal: signal() }), (e: { status?: number }) => e.status === 422);
});

test("Meshy：4枚を data URI で送り、待って GLB を受け取る", { skip }, async () => {
  const { meshyModel, MESHY_PARAMS } = await import("../server/src/providers/model.js");
  const views = ["a", "b", "c", "d"].map((x) => ({ data: Buffer.from(x), mediaType: "image/png" }));
  const progress: number[] = [];
  const glb = await meshyModel({ views, base: "shiba", signal: signal(), onProgress: (p) => progress.push(p) });
  assert.equal(glb.subarray(0, 4).toString(), "glTF");
  const create = meshySeen.find((s) => s.method === "POST")!;
  assert.equal(create.auth, "Bearer test-meshy-key");
  const body = create.body as Record<string, unknown> & { image_urls: string[] };
  assert.deepEqual(body.image_urls, views.map((v) => `data:image/png;base64,${v.data.toString("base64")}`));
  for (const [k, v] of Object.entries(MESHY_PARAMS)) assert.deepEqual(body[k], v);
  assert.equal(progress.at(-1), 1);
});

test("Meshy：失敗・GLB 以外・キーなしは失敗にする", { skip }, async () => {
  const { meshyModel } = await import("../server/src/providers/model.js");
  const views = [{ data: Buffer.from("a"), mediaType: "image/png" }];
  meshyMode = "failed";
  await assert.rejects(meshyModel({ views, base: "shiba", signal: signal(), onProgress: () => {} }), /作れませんでした/);
  meshyMode = "notglb";
  await assert.rejects(meshyModel({ views, base: "shiba", signal: signal(), onProgress: () => {} }), /GLB 以外/);
  delete process.env.MESHY_API_KEY;
  try {
    meshySeen.length = 0;
    await assert.rejects(meshyModel({ views, base: "shiba", signal: signal(), onProgress: () => {} }), /MESHY_API_KEY/);
    assert.equal(meshySeen.length, 0);
  } finally {
    process.env.MESHY_API_KEY = "test-meshy-key";
  }
});
