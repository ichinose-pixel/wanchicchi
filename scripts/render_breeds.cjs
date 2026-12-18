/**
 * 犬種の紹介画像（assets/breeds/*.jpg）を、アプリの3Dの犬から撮る。
 *
 *   npx expo export --platform web --output-dir dist   # web 版を作る
 *   node scripts/render_breeds.cjs dist                 # assets/breeds/raw-*.png ができる
 *
 * 1匹ずつ、むかえる → おうち画面で、3D（canvas）以外を見えなくして何枚か撮る。
 * 夜は部屋が暗くなるので、時計は日本の昼間（timezoneId とあわせて、実行する時刻にも注意）。
 * 犬の位置は毎回少し違うので、raw-<犬種>-<n>.png から良いものを選び、
 * 正方形（犬種の画像）と縦長（title.png）に切り抜いて使う。
 */
const { chromium } = require("playwright");
const http = require("http");
const fs = require("fs");
const path = require("path");

const root = path.resolve(process.argv[2] || "dist");
const base = process.argv[3] || "/";
const out = path.join(__dirname, "..", "assets", "breeds");
const PORT = 8094;
const srv = http
  .createServer((req, res) => {
    let p = path.join(root, decodeURIComponent(req.url.split("?")[0]));
    if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) p = path.join(root, base, "index.html");
    const t = { ".js": "text/javascript", ".html": "text/html", ".png": "image/png", ".json": "application/json" }[path.extname(p)] || "application/octet-stream";
    res.writeHead(200, { "Content-Type": t });
    fs.createReadStream(p).pipe(res);
  })
  .listen(PORT);

const BREEDS = [
  ["shiba", /柴犬/],
  ["poodle", /トイプードル/],
  ["dachshund", /ミニチュアダックスフンド/],
];

(async () => {
  const b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  // ONLY=poodle,dachshund のように、一部だけ撮り直せる
  const only = process.env.ONLY ? process.env.ONLY.split(",") : null;
  for (const [id, label] of BREEDS.filter(([id]) => !only || only.includes(id))) {
    const ctx = await b.newContext({ viewport: { width: 430, height: 760 }, deviceScaleFactor: 2, timezoneId: process.env.TZ_ID || "Asia/Tokyo" });
    const pg = await ctx.newPage();
    pg.on("console", (m) => /EARDBG/.test(m.text()) && console.log(m.text()));
    const url = `http://localhost:${PORT}${base}`;
    await pg.goto(url);
    await pg.waitForTimeout(2000);
    await pg.getByText("はじめる", { exact: true }).click();
    await pg.waitForTimeout(1200);
    await pg.getByRole("button", { name: label }).first().click();
    await pg.waitForTimeout(600);
    await pg.getByLabel("なまえ").fill("ちっち");
    await pg.getByText("この子をむかえる").click();
    await pg.waitForTimeout(3000);
    await pg.getByText("スキップ").click();
    await pg.addStyleTag({ content: "* { visibility: hidden !important } canvas { visibility: visible !important }" });
    await pg.waitForTimeout(12000);
    // 床をタップして呼ぶと、そこへ歩いてくる。
    // ダックスフンドは胴の長さが分かるよう、横切らせて横向きを撮る。ほかは手前に呼んで正面を撮る
    const side = id === "dachshund";
    for (let n = 0; n < Number(process.env.SHOTS || 6); n++) {
      if (side) await pg.mouse.click(n % 2 ? 380 : 50, 470);
      else await pg.mouse.click(215 + (n % 2 ? 40 : -40), 520);
      await pg.waitForTimeout(side ? 1800 : n === 0 ? 6000 : 4500);
      await pg.screenshot({ path: path.join(out, `raw-${id}-${n}.png`) });
      if (side) await pg.waitForTimeout(2500);
    }
    await ctx.close();
    console.log("done", id);
  }
  await b.close();
  srv.close();
})();
