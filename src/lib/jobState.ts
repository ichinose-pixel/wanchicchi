/** 専用3Dモデルの状態の扱い（通信やネイティブの部品を使わない部分。テスト用に分ける） */
import type { CustomModel } from "./types";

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
