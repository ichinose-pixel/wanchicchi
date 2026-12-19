/**
 * 小さな保存先（端末の登録・クレジット）。いまは DATA_DIR のファイル。
 * Cloud Run の /tmp は再起動で消えるため、公開時は Firestore などに差し替える（同じ get/put の形のまま）。
 */
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const DATA_DIR = process.env.DATA_DIR ?? path.resolve("data");
const file = (kind: string, key: string) => path.join(DATA_DIR, kind, createHash("sha256").update(key).digest("hex") + ".json");

export async function get<T>(kind: string, key: string): Promise<T | null> {
  try {
    return JSON.parse(await readFile(file(kind, key), "utf8")) as T;
  } catch {
    return null;
  }
}

export async function put(kind: string, key: string, value: unknown) {
  await mkdir(path.join(DATA_DIR, kind), { recursive: true });
  await writeFile(file(kind, key), JSON.stringify(value));
}

/** 同じ鍵への読み書きを順番にする（同時に来た要求で数がずれないように） */
const locks = new Map<string, Promise<unknown>>();
export function serial<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const prev = locks.get(key) ?? Promise.resolve();
  const next = prev.then(fn, fn);
  locks.set(key, next.catch(() => {}));
  return next;
}
