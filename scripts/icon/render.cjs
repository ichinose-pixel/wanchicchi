// アプリアイコン一式を描き出す: node scripts/icon/render.cjs assets （Playwright が必要）
const { chromium } = require('playwright');
const face = require('./face.js');
const out = process.argv[2];
const svg = (size, body, bg = '') => `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 1024 1024">${bg}${body}</svg>`;
const BG = `<defs><radialGradient id="g" cx="50%" cy="35%" r="75%"><stop offset="0" stop-color="#FFE9C7"/><stop offset="1" stop-color="#FFC38A"/></radialGradient></defs><rect width="1024" height="1024" fill="url(#g)"/>`;
const scale = (k, body) => `<g transform="translate(${512 - 512 * k} ${512 - 512 * k}) scale(${k})">${body}</g>`;
const jobs = [
  ['icon.png', 1024, svg(1024, scale(1.08, face()), BG), false],
  ['android-icon-background.png', 1024, svg(1024, '', BG), false],
  ['android-icon-foreground.png', 1024, svg(1024, scale(0.72, face())), true],
  ['android-icon-monochrome.png', 1024, svg(1024, scale(0.72, face({ mono: true }))), true],
  ['splash-icon.png', 1024, svg(1024, scale(0.95, face())), true],
  ['notification-icon.png', 96, svg(96, scale(1.15, face({ mono: true }))), true],
  ['favicon.png', 48, svg(48, scale(1.08, face()), BG), false],
];
(async () => {
  const b = await chromium.launch();
  for (const [name, size, s, transparent] of jobs) {
    const pg = await b.newPage({ viewport: { width: size, height: size } });
    await pg.setContent(`<html><body style="margin:0;background:transparent">${s}</body></html>`);
    await pg.screenshot({ path: `${out}/${name}`, omitBackground: transparent, clip: { x: 0, y: 0, width: size, height: size } });
    await pg.close();
  }
  await b.close();
})();
