import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { test } from "node:test";

// store/metadata/ja の文字数・URL・1行の決まりを、App Store Connect に送る前に確かめる（通信しない）
test("ストアの文言ファイルが App Store Connect の制限に収まっている", () => {
  const script = path.join(__dirname, "..", "scripts", "store", "asc_metadata.py");
  const r = spawnSync("python3", [script, "--check"], { encoding: "utf8" });
  assert.equal(r.status, 0, r.stdout + r.stderr);
});
