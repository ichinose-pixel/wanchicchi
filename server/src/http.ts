import type { IncomingMessage, ServerResponse } from "node:http";

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export function readBody(req: IncomingMessage, max: number): Promise<string> {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks: Buffer[] = [];
    req.on("data", (c: Buffer) => {
      size += c.length;
      if (size > max) {
        reject(new HttpError(413, "画像が大きすぎます"));
        req.destroy();
      } else chunks.push(c);
    });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

const cors = () => ({
  "Access-Control-Allow-Origin": process.env.CORS_ORIGIN ?? "*",
  "Access-Control-Allow-Headers": "Content-Type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
});

export function send(res: ServerResponse, status: number, body: unknown) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...cors() });
  res.end(body === null ? "" : JSON.stringify(body));
}

export function sendFile(res: ServerResponse, type: string, data: Buffer) {
  res.writeHead(200, { "Content-Type": type, "Content-Length": data.length, "Cache-Control": "no-store", ...cors() });
  res.end(data);
}

/** 呼び出し元の IP（Cloud Run などの前段があるときは X-Forwarded-For の先頭） */
export function clientIp(req: IncomingMessage): string {
  const f = req.headers["x-forwarded-for"];
  const first = (Array.isArray(f) ? f[0] : f)?.split(",")[0]?.trim();
  return first || req.socket.remoteAddress || "unknown";
}
