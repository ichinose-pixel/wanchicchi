/**
 * 写真から専用の3Dモデルを作る（写真から・段階2）。アプリ側の受け付け・様子見・受け取り。
 *
 * 流れ：写真を送る（利用者の同意のあと）→ サーバーが順に作る（犬かどうか → 全身の子犬の絵 → 立体化 → 骨と動き）
 * → アプリを開いている間に様子を見る → できたら GLB を書類フォルダに保存して、通知とお知らせ。
 * 一度保存すれば通信なしで使える。サーバーは作り終えた写真とモデルを決まった日数で消す（server/src/generate.ts）。
 */
import type { Prepared } from "./analyze";
import { hasServer, serverUrl } from "./server";
import type { BreedId } from "./breeds";
import type { CustomModel } from "./types";

/** サーバーで作る機能が使えるか（サーバーが「作る」を受け付けているかは、送ったときに分かる） */
export const canGenerate = hasServer;

export type JobView = { status: "queued" | "working" | "done" | "failed"; step: string | null; error: string | null };

/** 工程の名前（利用者に見せる） */
export const STEP_LABEL: Record<string, string> = {
  queued: "順番待ち",
  check: "写真をたしかめています",
  image: "全身の子犬の絵をかいています",
  model: "立体にしています",
  rig: "骨と動きをつけています",
  save: "スマホに保存しています",
};

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${serverUrl}${path}`, init);
  const body = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) throw new Error(body?.error ?? `HTTP ${res.status}`);
  return body;
}

/** 写真を送って作り始めてもらう。受付番号の入った状態を返す */
export async function requestModel(img: Prepared, base: BreedId, now = Date.now()): Promise<CustomModel> {
  const { jobId } = await call<{ jobId: string }>("/generate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ imageBase64: img.base64, mediaType: "image/jpeg", base, consent: true }),
  });
  return { jobId, status: "queued", step: "queued", uri: null, error: null, requestedAt: now, doneAt: null, seen: false, use: true };
}

export function jobStatus(jobId: string): Promise<JobView> {
  return call<JobView>(`/jobs/${encodeURIComponent(jobId)}`);
}

/** できたモデルを書類フォルダに保存して、その URI を返す（ブラウザ版は保存せずサーバーの URL） */
export async function downloadModel(jobId: string): Promise<string> {
  const url = `${serverUrl}/jobs/${encodeURIComponent(jobId)}/model.glb`;
  const { Platform } = await import("react-native");
  if (Platform.OS === "web") return url;
  const { Directory, File, Paths } = await import("expo-file-system");
  const dir = new Directory(Paths.document, "models");
  if (!dir.exists) dir.create({ intermediates: true });
  const dest = new File(dir, `${jobId.replace(/[^a-z0-9-]/gi, "")}.glb`);
  if (dest.exists) dest.delete();
  const file = await File.downloadFileAsync(url, dest);
  return file.uri;
}

/** 状態を1回すすめる（純粋な部分。テストできるように通信と分ける） */
export function applyJob(c: CustomModel, j: JobView): CustomModel {
  if (c.status === "done") return c;
  return { ...c, status: j.status === "done" ? "working" : j.status, step: j.status === "done" ? "save" : j.step, error: j.error };
}

/** 失敗の理由を、利用者に見せる文にする */
export function failText(e: unknown): string {
  const m = e instanceof Error ? e.message : String(e);
  if (/network|fetch|Failed to fetch|timed? ?out/i.test(m)) return "通信できませんでした。電波のよいところで、もう一度ためしてください。";
  return m.slice(0, 80);
}
