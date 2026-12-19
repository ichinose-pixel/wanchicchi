/**
 * サーバーに「本物のわんちっちのアプリから」と示す（Apple の App Attest。server/src/attest.ts と対）。
 *
 * - 初回：端末の安全な場所に鍵を作り、Apple に証明してもらってサーバーに登録する
 * - 料金のかかる要求のたび：サーバーの使い捨ての文字列＋本文の要約に、その鍵で署名してヘッダーに付ける
 * サーバーが確かめない設定（ATTEST_MODE=off。開発・試験用）なら何も付けない。
 * 写真や個人の情報は含まない（鍵の識別子と署名だけ）。
 */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Platform } from "react-native";
import { serverUrl } from "./server";

const KEY = "wanchicchi/attest/v1";
type Saved = { keyId: string; registered: boolean };

async function post<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(`${serverUrl}${path}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const json = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) throw new Error(json?.error ?? `HTTP ${res.status}`);
  return json;
}

const challenge = () => post<{ challenge: string; mode: "off" | "ios" }>("/attest/challenge", {});

async function integrity() {
  if (Platform.OS !== "ios") return null;
  const m = await import("@expo/app-integrity");
  return m.isSupported ? m : null;
}

async function ensureRegistered(): Promise<string> {
  const raw = await AsyncStorage.getItem(KEY);
  const saved = raw ? (JSON.parse(raw) as Saved) : null;
  if (saved?.registered) return saved.keyId;
  const m = await integrity();
  if (!m) throw new Error("この端末では本物のアプリかどうかを確かめられないため、使えません");
  const keyId = saved?.keyId ?? (await m.generateKeyAsync());
  await AsyncStorage.setItem(KEY, JSON.stringify({ keyId, registered: false }));
  const { challenge: c } = await challenge();
  const attestation = await m.attestKeyAsync(keyId, c);
  await post("/attest/register", { keyId, attestation, challenge: c });
  await AsyncStorage.setItem(KEY, JSON.stringify({ keyId, registered: true }));
  return keyId;
}

/** 署名する中身（サーバーの clientData と同じ形・同じ順） */
export async function clientData(c: string, path: string, body: string) {
  const Crypto = await import("expo-crypto");
  const h = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, body, { encoding: Crypto.CryptoEncoding.BASE64 });
  return JSON.stringify({ c, p: path, h });
}

async function headersFor(path: string, body: string): Promise<Record<string, string>> {
  const first = await challenge();
  if (first.mode === "off") return {};
  const keyId = await ensureRegistered();
  const m = (await integrity())!;
  // 登録で使い捨ての文字列を使ったので、署名用にもう1つもらう
  const { challenge: c } = await challenge();
  const assertion = await m.generateAssertionAsync(keyId, await clientData(c, path, body));
  return { "X-Wan-Key": keyId, "X-Wan-Assertion": assertion, "X-Wan-Challenge": c };
}

/**
 * 料金のかかる要求を送る。鍵がサーバーに知られていない（サーバーの入れ替えなど）・証明が古いときは、登録し直して1回だけやり直す。
 */
export async function signedPost(path: string, payload: unknown): Promise<Response> {
  const body = JSON.stringify(payload);
  for (let attempt = 0; ; attempt++) {
    const extra = await headersFor(path, body);
    const res = await fetch(`${serverUrl}${path}`, { method: "POST", headers: { "Content-Type": "application/json", ...extra }, body });
    if (res.status !== 401 || attempt > 0) return res;
    const err = ((await res.clone().json().catch(() => ({}))) as { error?: string }).error ?? "";
    if (!/^attest_(unknown|invalid)$/.test(err)) return res;
    await AsyncStorage.removeItem(KEY);
  }
}
