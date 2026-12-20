import { createServer } from "node:http";
import { ApiError } from "@google/genai";
import { analyze, analyzeProvider, MEDIA_TYPES, type MediaType } from "./analyze.js";
import { attestMode, newChallenge, register, verifyRequest } from "./attest.js";
import { billingOn } from "./billing.js";
import { HttpError, readBody, send, sendFile } from "./http.js";
import { createJob, getJob, jobModel, providers, sweep } from "./jobs.js";

const PORT = Number(process.env.PORT ?? 8787);
const MAX_BODY = 8 * 1024 * 1024; // 8MB（アプリ側で縮小してから送る）

function parseImage(raw: string) {
  const body = JSON.parse(raw) as { imageBase64?: unknown; mediaType?: unknown; base?: unknown; consent?: unknown };
  const mediaType = (MEDIA_TYPES as readonly unknown[]).includes(body.mediaType) ? (body.mediaType as MediaType) : null;
  if (typeof body.imageBase64 !== "string" || !body.imageBase64 || !mediaType) throw new HttpError(400, "imageBase64 と mediaType を指定してください");
  return { imageBase64: body.imageBase64, mediaType, base: typeof body.base === "string" ? body.base : "shiba", consent: body.consent === true };
}

createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", "http://x");
  try {
    if (req.method === "OPTIONS") return send(res, 204, null);
    if (req.method === "GET" && url.pathname === "/health") return send(res, 200, { ok: true, analyze: analyzeProvider, attest: attestMode, billing: billingOn ? "on" : "off", ...providers() });
    if (req.method === "POST" && url.pathname === "/attest/challenge") return send(res, 200, { challenge: newChallenge(), mode: attestMode });
    if (req.method === "POST" && url.pathname === "/attest/register") {
      await register(JSON.parse(await readBody(req, 64 * 1024)));
      return send(res, 200, { ok: true });
    }
    if (req.method === "POST" && url.pathname === "/analyze") {
      const raw = await readBody(req, MAX_BODY);
      await verifyRequest(req.headers, url.pathname, raw);
      const img = parseImage(raw);
      if (!img.consent) throw new HttpError(400, "写真を送ることへの同意が必要です");
      return send(res, 200, { traits: await analyze(img.imageBase64, img.mediaType) });
    }
    if (req.method === "POST" && url.pathname === "/generate") {
      const raw = await readBody(req, MAX_BODY);
      const owner = await verifyRequest(req.headers, url.pathname, raw);
      const img = parseImage(raw);
      if (!img.consent) throw new HttpError(400, "写真を送ることへの同意が必要です");
      const job = await createJob({ ...img, owner });
      return send(res, 202, { jobId: job.id });
    }
    const m = url.pathname.match(/^\/jobs\/([^/]+)(\/model\.glb)?$/);
    if (req.method === "GET" && m) {
      if (m[2]) {
        const glb = await jobModel(m[1]);
        return glb ? sendFile(res, "model/gltf-binary", glb) : send(res, 404, { error: "not found" });
      }
      const job = await getJob(m[1]);
      if (!job) return send(res, 404, { error: "not found" });
      return send(res, 200, { status: job.status, step: job.step, error: job.error, progress: job.progress });
    }
    return send(res, 404, { error: "not found" });
  } catch (e) {
    if (e instanceof HttpError) return send(res, e.status, { error: e.message });
    if (e instanceof SyntaxError) return send(res, 400, { error: "JSON が不正です" });
    if (e instanceof ApiError && e.status === 429) return send(res, 429, { error: "混み合っています。少し待ってからお試しください" });
    if (e instanceof ApiError) {
      console.error("Gemini API error", e.status);
      return send(res, 502, { error: "解析サービスでエラーが発生しました" });
    }
    console.error(e instanceof Error ? e.message : e);
    send(res, 500, { error: "サーバーエラー" });
  }
}).listen(PORT, () => {
  console.log(`wanchicchi server: http://localhost:${PORT} (analyze=${analyzeProvider}, image=${providers().image}, model=${providers().model}, rig=${providers().rig}, attest=${attestMode}, billing=${billingOn ? "on" : "off"})`);
  if (attestMode === "off") console.warn("ATTEST_MODE=off: 本物のアプリかどうかを確かめていません。公開するサーバーでは ATTEST_MODE=ios にしてください");
  sweep(Date.now(), true).catch(() => {});
  const timer: { unref?: () => void } = setInterval(() => sweep().catch(() => {}), 3_600_000) as never;
  timer.unref?.();
});
