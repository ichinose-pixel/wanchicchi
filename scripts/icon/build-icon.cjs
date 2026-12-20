/**
 * アプリのアイコン（案A：ひょっこり柴・空色）を assets に書き出す。費用なし（SVG をブラウザで PNG にする）。
 *   node scripts/icon/build-icon.cjs
 * 書き出すもの：icon.png（iOS・1024px・不透明）、android-icon-{background,foreground,monochrome}.png、favicon.png
 * Android の前景は、丸や角丸に切り抜かれても顔と前足が見えるように、まん中 2/3 ほどに縮めて置く。
 */
const path = require("path");
const { chromium } = require("playwright");
const { A, A_BG, A_BODY } = require("./make-proposals.cjs");

// 空の泡は背景の層に置く（前景・単色に入れない）
const BUBBLES = A_BODY.match(/<circle cx="160"[^\n]*/)[0];
const BODY = A_BODY.replace(BUBBLES, "");
const out = (f) => path.resolve(__dirname, "../../assets", f);
const svg = (defs, inner) => `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024"><defs>${defs}</defs>${inner}</svg>`;
// 前景：中心 (512,560) を基準に 0.62 倍（耳の先 ≈ y280、前足 ≈ y860。Android の切り抜きの内側に顔が入る）
const fg = `<clipPath id="c"><rect width="1024" height="1024"/></clipPath><g clip-path="url(#c)"><g transform="translate(512 560) scale(0.62) translate(-512 -560)">${BODY}</g></g>`;

(async () => {
  const b = await chromium.launch();
  const pg = await b.newPage({ viewport: { width: 1024, height: 1024 } });
  const shot = async (html, file, opts = {}) => {
    await pg.setContent(`<html><body style="margin:0;background:transparent">${html}</body></html>`);
    await pg.screenshot({ path: out(file), clip: { x: 0, y: 0, width: 1024, height: 1024 }, omitBackground: !!opts.transparent });
  };
  await shot(A, "icon.png");
  await shot(svg(A_BG.defs, `<rect width="1024" height="1024" fill="${A_BG.fill}"/>${BUBBLES}`), "android-icon-background.png");
  await shot(svg("", fg), "android-icon-foreground.png", { transparent: true });
  // 単色（テーマアイコン）：明るい毛の部分だけを白で残し、線と目は抜く（顔が読めるように）
  await pg.setContent(`<html><body style="margin:0;background:transparent"><canvas id="cv" width="1024" height="1024"></canvas><img id="im" src="data:image/svg+xml;base64,${Buffer.from(svg("", fg)).toString("base64")}"></body></html>`);
  const png = await pg.evaluate(async () => {
    const im = document.getElementById("im");
    await im.decode();
    const cv = document.getElementById("cv");
    const ctx = cv.getContext("2d");
    ctx.drawImage(im, 0, 0);
    const d = ctx.getImageData(0, 0, 1024, 1024);
    for (let i = 0; i < d.data.length; i += 4) {
      const [r, g, bl, a] = [d.data[i], d.data[i + 1], d.data[i + 2], d.data[i + 3]];
      const lum = 0.299 * r + 0.587 * g + 0.114 * bl;
      const keep = Math.max(0, Math.min(1, (lum - 70) / 50)) * (a / 255);
      d.data[i] = d.data[i + 1] = d.data[i + 2] = 255;
      d.data[i + 3] = Math.round(keep * 255);
    }
    ctx.putImageData(d, 0, 0);
    return cv.toDataURL("image/png");
  });
  require("fs").writeFileSync(out("android-icon-monochrome.png"), Buffer.from(png.split(",")[1], "base64"));
  await pg.setViewportSize({ width: 48, height: 48 });
  await pg.setContent(`<html><body style="margin:0"><img src="data:image/svg+xml;base64,${Buffer.from(A).toString("base64")}" style="width:48px;height:48px;display:block"></body></html>`);
  await pg.waitForTimeout(100);
  await pg.screenshot({ path: out("favicon.png"), clip: { x: 0, y: 0, width: 48, height: 48 } });
  await b.close();
})();
