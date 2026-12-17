// 製品に含まれるオープンソースのライセンス一覧を作る（npm run licenses）
import { execSync } from "node:child_process";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";

const tree = JSON.parse(execSync("npm ls --omit=dev --all --json", { maxBuffer: 64 * 1024 * 1024 }).toString());
const seen = new Map();
const walk = (deps) => {
  for (const [name, info] of Object.entries(deps ?? {})) {
    if (!info.version || seen.has(name)) continue;
    const pkgPath = join("node_modules", name, "package.json");
    let license = "UNKNOWN";
    if (existsSync(pkgPath)) {
      const pkg = JSON.parse(readFileSync(pkgPath, "utf8"));
      license = typeof pkg.license === "string" ? pkg.license : pkg.license?.type ?? (pkg.licenses?.map((l) => l.type).join(" OR ") || "UNKNOWN");
    }
    seen.set(name, { name, version: info.version, license });
    walk(info.dependencies);
  }
};
walk(tree.dependencies);
const list = [...seen.values()].sort((a, b) => a.name.localeCompare(b.name));
writeFileSync(
  "src/content/licenses.generated.ts",
  `// scripts/gen_licenses.mjs で自動生成（手で編集しない）\nexport const LICENSES: { name: string; version: string; license: string }[] = ${JSON.stringify(list, null, 1)};\n`,
);
const unknown = list.filter((l) => l.license === "UNKNOWN");
console.log(`${list.length} packages${unknown.length ? `, unknown: ${unknown.map((u) => u.name).join(", ")}` : ""}`);
const counts = {};
list.forEach((l) => (counts[l.license] = (counts[l.license] ?? 0) + 1));
console.log(counts);
