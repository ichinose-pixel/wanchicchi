import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import vm from "node:vm";

// iPhone でホームを開くと落ちていた原因の再発防止（metro.config.js）
test("three はどこから読んでも ES モジュール版になる", () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const config = require("../metro.config.js");
  for (const platform of ["ios", "android", "web"]) {
    const r = config.resolver.resolveRequest({}, "three", platform);
    assert.equal(r.type, "sourceFile");
    assert.ok(r.filePath.endsWith(path.join("three", "build", "three.module.js")), r.filePath);
  }
});

test("three.cjs は React Native の process（emitWarning なし）では読み込みで例外になる", () => {
  const file = path.join(path.dirname(require.resolve("three")), "three.cjs");
  const src = readFileSync(file, "utf8");
  const ctx = vm.createContext({ process: { env: {} }, module: { exports: {} }, require: () => ({}) });
  assert.throws(() => vm.runInContext(src, ctx), (e: Error) => e.name === "TypeError");
});
