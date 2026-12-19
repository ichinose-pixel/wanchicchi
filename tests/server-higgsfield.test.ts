/**
 * Higgsfield の方式を、偽の Higgsfield（この試験の中で立てる HTTP サーバー）相手に動かす。本物には一切つながない。
 */
import assert from "node:assert/strict";
import { createServer, type Server } from "node:http";
import { after, before, beforeEach, test } from "node:test";

let srv: Server;
let base = "";
const seen: { method: string; path: string; auth: string | undefined; body: unknown }[] = [];
let mode: "ok" | "nsfw" | "notglb" = "ok";
const GLB = Buffer.concat([Buffer.from("glTF"), Buffer.alloc(16)]);

before(async () => {
  srv = createServer(async (req, res) => {
    const chunks: Buffer[] = [];
    for await (const c of req) chunks.push(c as Buffer);
    const raw = Buffer.concat(chunks).toString();
    const path = req.url ?? "";
    seen.push({ method: req.method ?? "", path, auth: req.headers.authorization, body: raw && req.headers["content-type"] === "application/json" ? JSON.parse(raw) : null });
    const json = (o: unknown) => (res.writeHead(200, { "Content-Type": "application/json" }), res.end(JSON.stringify(o)));
    if (path === "/files/generate-upload-url") return json({ upload_url: `${base}/put/1`, public_url: `${base}/pub/photo.jpg` });
    if (path === "/put/1") return res.writeHead(200).end();
    if (path === "/img/test") return json({ status: "queued", request_id: "r-img" });
    if (path === "/3d/test") return json({ status: "queued", request_id: "r-3d" });
    if (path === "/requests/r-img/status") return json(mode === "nsfw" ? { status: "nsfw", request_id: "r-img" } : { status: "completed", request_id: "r-img", status_url: `${base}/x`, images: [{ url: `${base}/out/puppy.png` }] });
    if (path === "/requests/r-3d/status") return json({ status: "completed", request_id: "r-3d", model: { url: `${base}/out/dog.glb` } });
    if (path === "/out/puppy.png") return res.writeHead(200).end(Buffer.from("PNG"));
    if (path === "/out/dog.glb") return res.writeHead(200).end(mode === "notglb" ? Buffer.from("<html>") : GLB);
    res.writeHead(404).end();
  });
  await new Promise<void>((r) => srv.listen(0, "127.0.0.1", r));
  const addr = srv.address();
  base = `http://127.0.0.1:${typeof addr === "object" && addr ? addr.port : 0}`;
  Object.assign(process.env, {
    HF_BASE_URL: base,
    HF_CREDENTIALS: "test-id:test-secret",
    HIGGSFIELD_CONFIRMED: "1",
    HF_IMAGE_ENDPOINT: "img/test",
    HF_IMAGE_FIELD: "input_images[]",
    HF_3D_ENDPOINT: "3d/test",
    HF_POLL_MS: "5",
  });
});

after(() => srv.close());
beforeEach(() => {
  seen.length = 0;
  mode = "ok";
});

const signal = () => new AbortController().signal;

test("写真 → 全身の絵 → GLB：鍵の形・預け入れ・項目名・既定の立体化の入力", async () => {
  const { higgsfieldImage, higgsfieldModel, DEFAULT_3D_PARAMS } = await import("../server/src/providers/higgsfield.js");
  const img = await higgsfieldImage({ photo: Buffer.from("jpg"), mediaType: "image/jpeg", signal: signal() });
  assert.equal(img.url, `${base}/out/puppy.png`);
  assert.equal(img.mediaType, "image/png");
  const imgReq = seen.find((s) => s.path === "/img/test")!;
  assert.deepEqual((imgReq.body as { input_images: string[] }).input_images, [`${base}/pub/photo.jpg`]);
  assert.match((imgReq.body as { prompt: string }).prompt, /puppy/);
  assert.ok(seen.filter((s) => !s.path.startsWith("/put") && !s.path.startsWith("/out")).every((s) => s.auth === "Key test-id:test-secret"));

  const progress: number[] = [];
  const glb = await higgsfieldModel({ photo: img.data, mediaType: img.mediaType, imageUrl: img.url, signal: signal(), onProgress: (p) => progress.push(p) });
  assert.equal(glb.subarray(0, 4).toString(), "glTF");
  const req3d = seen.find((s) => s.path === "/3d/test")!;
  assert.deepEqual(req3d.body, { ...DEFAULT_3D_PARAMS, image_url: img.url });
  assert.equal(progress.at(-1), 1);
});

test("nsfw は利用者向けの写真の問題（422）、GLB 以外は失敗", async () => {
  const { higgsfieldImage, higgsfieldModel } = await import("../server/src/providers/higgsfield.js");
  mode = "nsfw";
  await assert.rejects(higgsfieldImage({ photo: Buffer.from("jpg"), mediaType: "image/jpeg", signal: signal() }), (e: { status?: number }) => e.status === 422);
  mode = "notglb";
  await assert.rejects(higgsfieldModel({ photo: Buffer.from("x"), mediaType: "image/png", signal: signal(), onProgress: () => {} }), /GLB 以外/);
});

test("確認の旗がないと本物は呼ばない", async () => {
  const { higgsfieldModel } = await import("../server/src/providers/higgsfield.js");
  delete process.env.HIGGSFIELD_CONFIRMED;
  try {
    await assert.rejects(higgsfieldModel({ photo: Buffer.from("x"), mediaType: "image/png", signal: signal(), onProgress: () => {} }), /HIGGSFIELD_CONFIRMED/);
    assert.equal(seen.length, 0);
  } finally {
    process.env.HIGGSFIELD_CONFIRMED = "1";
  }
});

test("返り値から URL を探す", async () => {
  const { findUrl } = await import("../server/src/providers/higgsfield.js");
  assert.equal(findUrl({ status_url: "https://a/x", images: [{ url: "https://c/i.webp" }] }, "image"), "https://c/i.webp");
  assert.equal(findUrl({ result: { model_glb: "https://c/m?sig=1" } }, "glb"), "https://c/m?sig=1");
  assert.equal(findUrl({ files: ["https://c/a.obj", "https://c/a.glb?x=1"] }, "glb"), "https://c/a.glb?x=1");
  assert.equal(findUrl({ status: "completed" }, "glb"), null);
});
