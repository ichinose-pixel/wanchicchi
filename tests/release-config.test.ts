/** 運営者の表記（個人名義にした。2026-12-20）。前の法人名が残っていないこと */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { APP_CONFIG } from "../src/lib/config";

const root = path.resolve(import.meta.dirname, "..");

test("運営者名・問い合わせ先・規約に前の法人名が残っていない", () => {
  assert.doesNotMatch(APP_CONFIG.operator, /LIDGE/i);
  assert.doesNotMatch(APP_CONFIG.supportEmail, /lidge/i);
  for (const f of ["docs/privacy.md", "docs/terms.md"]) assert.doesNotMatch(readFileSync(path.join(root, f), "utf8"), /LIDGE|lidge/, f);
});
