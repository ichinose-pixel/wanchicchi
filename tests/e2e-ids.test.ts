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
