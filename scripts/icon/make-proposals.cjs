const fs = require("fs");
const { chromium } = require("playwright");
const O = "#3B2A20"; // 線
const W = 22;

function eyes(cx, cy, dx, r, ring) {
  return [-1, 1].map((s) => `
    ${ring ? `<ellipse cx="${cx + s * dx}" cy="${cy}" rx="${r * 1.45}" ry="${r * 1.5}" fill="${ring}"/>` : ""}
    <ellipse cx="${cx + s * dx}" cy="${cy}" rx="${r}" ry="${r * 1.12}" fill="${O}"/>
    <circle cx="${cx + s * dx + r * 0.32}" cy="${cy - r * 0.38}" r="${r * 0.36}" fill="#fff"/>
    <circle cx="${cx + s * dx - r * 0.3}" cy="${cy + r * 0.42}" r="${r * 0.15}" fill="#fff" opacity="0.9"/>`).join("");
}
function mouth(cx, cy, w, tongue = true) {
  return `
    <path d="M${cx} ${cy - 34} V${cy}" stroke="${O}" stroke-width="${W * 0.8}" stroke-linecap="round"/>
    ${tongue ? `<path d="M${cx - 30} ${cy + 4} Q${cx - 32} ${cy + 64} ${cx} ${cy + 66} Q${cx + 32} ${cy + 64} ${cx + 30} ${cy + 4} Z" fill="#FF7E8A" stroke="${O}" stroke-width="${W * 0.7}" stroke-linejoin="round"/>` : ""}
    <path d="M${cx - w} ${cy - 14} Q${cx - w / 2} ${cy + 26} ${cx} ${cy} Q${cx + w / 2} ${cy + 26} ${cx + w} ${cy - 14}" fill="none" stroke="${O}" stroke-width="${W * 0.8}" stroke-linecap="round" stroke-linejoin="round"/>`;
}
function nose(cx, cy, s = 1) {
  return `<path d="M${cx - 50 * s} ${cy - 22 * s} Q${cx} ${cy - 40 * s} ${cx + 50 * s} ${cy - 22 * s} Q${cx + 46 * s} ${cy + 22 * s} ${cx} ${cy + 30 * s} Q${cx - 46 * s} ${cy + 22 * s} ${cx - 50 * s} ${cy - 22 * s} Z" fill="${O}"/>
    <ellipse cx="${cx - 12 * s}" cy="${cy - 16 * s}" rx="${16 * s}" ry="${9 * s}" fill="#fff" opacity="0.55"/>`;
}
const blush = (cx, cy, dx) => [-1, 1].map((s) => `<ellipse cx="${cx + s * dx}" cy="${cy}" rx="52" ry="30" fill="#FF8FA0" opacity="0.55"/>`).join("");
const frame = (bg, body) => `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024"><defs>${bg.defs}</defs><rect width="1024" height="1024" fill="${bg.fill}"/>${body}</svg>`;

// A：ひょっこり柴（空色）。顔が画面いっぱい、下の縁に前足をかける
const A_BG = { defs: `<radialGradient id="g" cx="50%" cy="30%" r="80%"><stop offset="0" stop-color="#9FE3F5"/><stop offset="1" stop-color="#3AA6DA"/></radialGradient>`, fill: "url(#g)" };
const A_BODY = `
  <circle cx="160" cy="170" r="26" fill="#fff" opacity="0.55"/><circle cx="880" cy="250" r="16" fill="#fff" opacity="0.5"/><circle cx="830" cy="140" r="9" fill="#fff" opacity="0.6"/>
  <g stroke="${O}" stroke-width="${W}" stroke-linejoin="round">
    <path d="M200 470 L250 150 Q262 110 300 130 L470 300 Z" fill="#F0913F"/>
    <path d="M824 470 L774 150 Q762 110 724 130 L554 300 Z" fill="#F0913F"/>
  </g>
  <path d="M255 410 L285 200 L420 320 Z" fill="#FFD9B8"/><path d="M769 410 L739 200 L604 320 Z" fill="#FFD9B8"/>
  <path d="M512 270 C760 270 900 420 900 640 C900 860 740 1010 512 1010 C284 1010 124 860 124 640 C124 420 264 270 512 270 Z" fill="#F0913F" stroke="${O}" stroke-width="${W}"/>
  <path d="M512 560 C640 520 760 560 840 650 C860 860 720 1000 512 1000 C304 1000 164 860 184 650 C264 560 384 520 512 560 Z" fill="#FFF4E2"/>
  <ellipse cx="400" cy="470" rx="40" ry="24" fill="#FFF4E2"/><ellipse cx="624" cy="470" rx="40" ry="24" fill="#FFF4E2"/>
  ${eyes(512, 580, 150, 52)}
  ${blush(512, 690, 250)}
  ${nose(512, 690)}
  ${mouth(512, 770, 90)}
  <g stroke="${O}" stroke-width="${W}" fill="#FFF4E2"><path d="M220 1040 Q220 900 330 900 Q440 900 440 1040 Z"/><path d="M584 1040 Q584 900 694 900 Q804 900 804 1040 Z"/></g>
  <g stroke="${O}" stroke-width="${W * 0.7}" stroke-linecap="round"><path d="M300 945 V990"/><path d="M360 945 V990"/><path d="M664 945 V990"/><path d="M724 945 V990"/></g>
  `;
const A = frame(A_BG, A_BODY);

// B：トイプードル（ミント）。もこもこの輪郭とハートのタグの首輪
const puff = (cx, cy, r, n, fill) => {
  let d = "";
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    d += `<circle cx="${cx + Math.cos(a) * r}" cy="${cy + Math.sin(a) * r}" r="${r * 0.32}" fill="${fill}"/>`;
  }
  return d;
};
const B = frame(
  { defs: `<radialGradient id="g" cx="50%" cy="35%" r="80%"><stop offset="0" stop-color="#C7F2DC"/><stop offset="1" stop-color="#47BE8C"/></radialGradient>`, fill: "url(#g)" },
  `
  <g>
    <g stroke="${O}" stroke-width="${W * 2}">${puff(230, 560, 120, 9, "#E8A56A")}${puff(794, 560, 120, 9, "#E8A56A")}${puff(512, 230, 110, 10, "#E8A56A")}</g>
    ${puff(230, 560, 120, 9, "#E8A56A")}${puff(794, 560, 120, 9, "#E8A56A")}${puff(512, 230, 110, 10, "#E8A56A")}
    <circle cx="230" cy="560" r="130" fill="#E8A56A"/><circle cx="794" cy="560" r="130" fill="#E8A56A"/><circle cx="512" cy="230" r="120" fill="#E8A56A"/>
  </g>
  <ellipse cx="512" cy="560" rx="300" ry="290" fill="#F2B97F" stroke="${O}" stroke-width="${W}"/>
  <ellipse cx="512" cy="700" rx="170" ry="130" fill="#FCE3C4"/>
  ${eyes(512, 560, 120, 46)}
  ${blush(512, 660, 200)}
  ${nose(512, 670, 0.85)}
  ${mouth(512, 740, 70)}
  <path d="M300 860 Q512 930 724 860" fill="none" stroke="#E8455A" stroke-width="44" stroke-linecap="round"/>
  <path d="M300 860 Q512 930 724 860" fill="none" stroke="${O}" stroke-width="${W * 0.5}" stroke-linecap="round" opacity="0.25"/>
  <path d="M512 1000 C430 950 420 900 455 885 C480 875 500 890 512 905 C524 890 544 875 569 885 C604 900 594 950 512 1000 Z" fill="#FFD447" stroke="${O}" stroke-width="${W * 0.8}" stroke-linejoin="round"/>
  `,
);

// C：ブラック＆タンのダックス（黄色）。首をかしげて、ハートのふきだし
const C = frame(
  { defs: `<radialGradient id="g" cx="45%" cy="35%" r="80%"><stop offset="0" stop-color="#FFF0A0"/><stop offset="1" stop-color="#FFB703"/></radialGradient>`, fill: "url(#g)" },
  `
  <g transform="rotate(-10 512 600)">
    <g stroke="${O}" stroke-width="${W}" stroke-linejoin="round">
      <path d="M250 380 C120 420 110 700 190 800 C240 860 320 820 330 740 L340 430 Z" fill="#4A3426"/>
      <path d="M774 380 C904 420 914 700 834 800 C784 860 704 820 694 740 L684 430 Z" fill="#4A3426"/>
    </g>
    <path d="M512 280 C720 280 820 420 820 600 C820 800 690 900 512 900 C334 900 204 800 204 600 C204 420 304 280 512 280 Z" fill="#4A3426" stroke="${O}" stroke-width="${W}"/>
    <path d="M512 620 C610 620 690 680 690 770 C690 860 610 905 512 905 C414 905 334 860 334 770 C334 680 414 620 512 620 Z" fill="#D98C4A"/>
    <ellipse cx="400" cy="480" rx="38" ry="26" fill="#D98C4A"/><ellipse cx="624" cy="480" rx="38" ry="26" fill="#D98C4A"/>
    ${eyes(512, 565, 120, 48, "#7A5440")}
    ${nose(512, 690, 0.9)}
    ${mouth(512, 770, 74)}
    ${[-1, 1].map((k) => `<ellipse cx="${512 + k * 215}" cy="680" rx="52" ry="30" fill="#FF7F96" opacity="0.85"/>`).join("")}
  </g>
  <g transform="translate(770 210) rotate(8)">
    <path d="M-120 -90 H120 Q160 -90 160 -50 V50 Q160 90 120 90 H-10 L-60 140 L-50 90 H-120 Q-160 90 -160 50 V-50 Q-160 -90 -120 -90 Z" fill="#fff" stroke="${O}" stroke-width="${W * 0.8}" stroke-linejoin="round"/>
    <path d="M0 60 C-70 20 -80 -20 -55 -40 C-35 -55 -12 -45 0 -25 C12 -45 35 -55 55 -40 C80 -20 70 20 0 60 Z" fill="#FF5C7A"/>
  </g>
  `,
);

module.exports = { A, A_BG, A_BODY, frame };
if (require.main !== module) return;
const OUT = require("path").resolve(__dirname, "../../docs/icon-proposals");
process.chdir(OUT);
(async () => {
  const sets = { A, B, C };
  const b = await chromium.launch();
  const pg = await b.newPage({ viewport: { width: 1024, height: 1024 } });
  for (const [k, svg] of Object.entries(sets)) {
    fs.writeFileSync(`icon-${k}.svg`, svg);
    await pg.setContent(`<html><body style="margin:0">${svg}</body></html>`);
    await pg.screenshot({ path: `icon-${k}.png`, clip: { x: 0, y: 0, width: 1024, height: 1024 } });
  }
  // 比べる用：今のアイコンと3案を、ホーム画面の大きさ（角丸・小さい表示）で並べる
  const cur = fs.readFileSync(require("path").resolve(__dirname, "../../assets/icon.png")).toString("base64");
  const tile = (src, label, size) => `<div style="text-align:center;font:600 22px sans-serif;color:#333"><img src="${src}" style="width:${size}px;height:${size}px;border-radius:${size * 0.225}px;box-shadow:0 4px 14px rgba(0,0,0,.25)"><div style="margin-top:8px">${label}</div></div>`;
  const items = [["data:image/png;base64," + cur, "いま"], ...Object.keys(sets).map((k) => ["data:image/png;base64," + fs.readFileSync(`icon-${k}.png`).toString("base64"), `案${k}`])];
  const row = (size) => `<div style="display:flex;gap:48px;justify-content:center;margin:28px 0">${items.map(([s, l]) => tile(s, l, size)).join("")}</div>`;
  await pg.setViewportSize({ width: 1400, height: 820 });
  await pg.setContent(`<html><body style="margin:0;padding:20px;background:linear-gradient(#e9eef5,#cfd8e6)">${row(240)}${row(120)}${row(60)}</body></html>`);
  await pg.waitForTimeout(300);
  await pg.screenshot({ path: "compare.png", fullPage: true });
  await b.close();
})();
