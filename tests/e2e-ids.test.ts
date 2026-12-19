import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";

// シミュレーターの通しテスト（.maestro/welcome.yaml）が使う目印が、画面のコードに残っていること
test("通しテストの testID が画面にある", () => {
  const root = path.join(__dirname, "..");
  const read = (p: string) => readFileSync(path.join(root, p), "utf8");
  const flow = read(".maestro/welcome.yaml");
  const src = ["src/app/index.tsx", "src/app/create.tsx", "src/app/home.tsx"].map(read).join("\n");
  const ids = [...flow.matchAll(/id: (\S+)/g)].map((m) => m[1]);
  assert.ok(ids.length >= 5);
  for (const id of ids) {
    const needle = id.replace("${BREED}", "");
    assert.ok(id.includes("${BREED}") ? src.includes("`breed-${b.id}`") : src.includes(`"${needle}"`), `testID ${id} が見つからない`);
  }
  for (const b of ["shiba", "poodle", "dachshund"]) assert.ok(read("src/lib/breeds.ts").includes(`id: "${b}"`));
});

// pipefail の下で `… | grep -q` / `… | head` を使うと、前のコマンドが SIGPIPE で終わって失敗扱いになる（誤判定の原因）
test("通しテストのスクリプトに SIGPIPE で誤判定する書き方がない", () => {
  const sh = readFileSync(path.join(__dirname, "..", "scripts", "ci", "ios_sim_e2e.sh"), "utf8");
  const code = sh.split("\n").filter((l) => !l.trim().startsWith("#")).join("\n");
  assert.doesNotMatch(code, /\|\s*grep -[a-zA-Z]*q/);
  assert.doesNotMatch(code, /\|\s*head\b/);
});

// macOS の bash 3.2 は、$VAR の直後の日本語（全角かっこ等）まで変数名とみなすことがあり、set -u で
// 「unbound variable」になる（3回目の通しテストで、全部通った後にこれで失敗した）。直後が ASCII 以外なら ${VAR} と書く
test("シェルの $VAR の直後に日本語を続けない", () => {
  const root = path.join(__dirname, "..");
  for (const f of ["scripts/ci/ios_sim_e2e.sh", "codemagic.yaml"]) {
    const text = readFileSync(path.join(root, f), "utf8");
    assert.doesNotMatch(text, /\$[A-Za-z_][A-Za-z0-9_]*[^\x00-\x7F]/, f);
  }
});
