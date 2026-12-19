/**
 * 本物のアプリからの呼び出しだけを受け付ける（Apple の App Attest）。
 *
 * 1. アプリ：POST /attest/challenge で使い捨ての文字列をもらう
 * 2. アプリ：端末の安全な場所で鍵を作り（generateKey）、Apple に証明してもらって（attestKey）POST /attest/register
 *    → サーバーは証明書が Apple のものか・このアプリ（チームID＋バンドルID）か・使い捨ての文字列と合うかを確かめ、公開鍵を保存
 * 3. 料金のかかる要求（/analyze・/generate）のたびに：新しい使い捨ての文字列＋本文の要約に、その鍵で署名（generateAssertion）
 *    → サーバーは署名・数え上げ（リプレイ防止）・使い捨ての文字列を確かめる
 *
 * ATTEST_MODE=off のときは確かめない（手元の開発・自動テスト用）。公開するサーバーでは ios にする。
 * Android（Play Integrity）はまだない。Android 版を出すときに足す。
 */
import { createHash, randomBytes } from "node:crypto";
import { verifyAssertion, verifyAttestation } from "node-app-attest";
import { HttpError } from "./http.js";
import { get, put, serial } from "./store.js";

export const attestMode = (process.env.ATTEST_MODE ?? "off") as "off" | "ios";
const TEAM_ID = process.env.APPLE_TEAM_ID ?? "Q632QFMNAP";
const BUNDLE_ID = process.env.APPLE_BUNDLE_ID ?? "jp.ichinose.wanchicchi";
/** Xcode から入れた開発版（development 環境）の証明も受け付けるか。TestFlight・App Store 版は production */
const ALLOW_DEV = process.env.ATTEST_ALLOW_DEV === "1";
const CHALLENGE_MS = 5 * 60_000;

type Device = { keyId: string; publicKey: string; signCount: number; environment: string; createdAt: number };

const challenges = new Map<string, number>();

export function newChallenge(): string {
  const now = Date.now();
  for (const [c, at] of challenges) if (now - at > CHALLENGE_MS) challenges.delete(c);
  const c = randomBytes(24).toString("base64url");
  challenges.set(c, now);
  return c;
}

/** 使い捨ての文字列を1回だけ使う */
function takeChallenge(c: unknown) {
  if (typeof c !== "string" || !challenges.has(c) || Date.now() - challenges.get(c)! > CHALLENGE_MS) {
    throw new HttpError(401, "attest_challenge");
  }
  challenges.delete(c);
}

export async function register(body: { keyId?: unknown; attestation?: unknown; challenge?: unknown }) {
  if (typeof body.keyId !== "string" || typeof body.attestation !== "string") throw new HttpError(400, "keyId と attestation を指定してください");
  takeChallenge(body.challenge);
  try {
    const r = verifyAttestation({
      attestation: Buffer.from(body.attestation, "base64"),
      challenge: body.challenge as string,
      keyId: body.keyId,
      bundleIdentifier: BUNDLE_ID,
      teamIdentifier: TEAM_ID,
      allowDevelopmentEnvironment: ALLOW_DEV,
    });
    const device: Device = { keyId: r.keyId, publicKey: r.publicKey, signCount: 0, environment: r.environment, createdAt: Date.now() };
    await put("devices", r.keyId, device);
  } catch (e) {
    console.warn("attestation rejected:", e instanceof Error ? e.message : e);
    throw new HttpError(401, "attest_invalid");
  }
}

/** 署名する中身：使い捨ての文字列・道すじ・本文の SHA-256（本文のすり替えを防ぐ） */
export const clientData = (challenge: string, pathname: string, body: string) =>
  JSON.stringify({ c: challenge, p: pathname, h: createHash("sha256").update(body).digest("base64") });

/**
 * 料金のかかる要求を確かめる。通ったら端末の鍵の識別子（クレジットの持ち主）を返す。
 * ATTEST_MODE=off のときは、アプリが送る仮の識別子（なければ "dev"）を返す。
 */
export async function verifyRequest(headers: Record<string, string | string[] | undefined>, pathname: string, body: string): Promise<string> {
  const h = (k: string) => {
    const v = headers[k];
    return Array.isArray(v) ? v[0] : v;
  };
  const keyId = h("x-wan-key");
  if (attestMode === "off") return keyId || "dev";
  const assertion = h("x-wan-assertion");
  const challenge = h("x-wan-challenge");
  if (!keyId || !assertion || !challenge) throw new HttpError(401, "attest_required");
  takeChallenge(challenge);
  return serial(`device:${keyId}`, async () => {
    const device = await get<Device>("devices", keyId);
    if (!device) throw new HttpError(401, "attest_unknown");
    try {
      const r = verifyAssertion({
        assertion: Buffer.from(assertion, "base64"),
        payload: clientData(challenge, pathname, body),
        publicKey: device.publicKey,
        bundleIdentifier: BUNDLE_ID,
        teamIdentifier: TEAM_ID,
        signCount: device.signCount,
      });
      await put("devices", keyId, { ...device, signCount: r.signCount });
    } catch (e) {
      console.warn("assertion rejected:", e instanceof Error ? e.message : e);
      throw new HttpError(401, "attest_invalid");
    }
    return keyId;
  });
}
