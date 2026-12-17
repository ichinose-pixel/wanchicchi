// アプリ内の規約・ポリシー（src/content/legal.ts）から、ストアに載せるURL用のMarkdownを作る（npm run legal）
import { writeFileSync } from "node:fs";
import { PRIVACY, TERMS, type LegalDoc } from "../src/content/legal";

const md = (d: LegalDoc) =>
  `# わんちっち ${d.title}\n\n` + d.sections.map((x) => (x.h ? `## ${x.h}\n\n` : "") + x.body.split("\n").join("  \n")).join("\n\n") + "\n";

writeFileSync("docs/privacy.md", md(PRIVACY));
writeFileSync("docs/terms.md", md(TERMS));
console.log("docs/privacy.md, docs/terms.md を更新しました");
