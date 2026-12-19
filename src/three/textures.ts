/**
 * 部屋の質感（床板・布・壁・テニスボール など）をコードで作る。
 * 画像ファイルを使わないのでアプリが軽く、端末（expo-gl）でもブラウザでも同じように作れる。
 */
import * as THREE from "three";

type RGB = [number, number, number];

/** 決まった乱数（毎回同じ模様にする） */
function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

/** なめらかなノイズ（格子の値を補間。周期 period でつながる） */
function noise2(seed: number, period: number) {
  const r = rng(seed);
  const g = Array.from({ length: period * period }, () => r());
  const at = (x: number, y: number) => g[(((y % period) + period) % period) * period + (((x % period) + period) % period)];
  const sm = (t: number) => t * t * (3 - 2 * t);
  return (x: number, y: number) => {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const fx = sm(x - xi);
    const fy = sm(y - yi);
    const a = at(xi, yi) + (at(xi + 1, yi) - at(xi, yi)) * fx;
    const b = at(xi, yi + 1) + (at(xi + 1, yi + 1) - at(xi, yi + 1)) * fx;
    return a + (b - a) * fy;
  };
}

function make(size: number, fill: (x: number, y: number) => RGB | [number, number, number, number], opts: { repeat?: boolean; srgb?: boolean } = {}) {
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const c = fill(x, y);
      const i = (y * size + x) * 4;
      data[i] = clamp255(c[0]);
      data[i + 1] = clamp255(c[1]);
      data[i + 2] = clamp255(c[2]);
      data[i + 3] = c.length > 3 ? clamp255((c as number[])[3]) : 255;
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  if (opts.srgb !== false) tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = opts.repeat === false ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

const clamp255 = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const mul = (c: RGB, k: number): RGB => [c[0] * k, c[1] * k, c[2] * k];

const cache = new Map<string, THREE.Texture>();
function cached(key: string, build: () => THREE.Texture) {
  let t = cache.get(key);
  if (!t) {
    t = build();
    cache.set(key, t);
  }
  return t;
}

/** フローリング（横向きの板。1枚の画像に板 8 列） */
export const woodFloor = () =>
  cached("wood", () => {
    const N = 512;
    const rows = 8;
    const r = rng(11);
    const grain = noise2(3, 64);
    const fine = noise2(5, 128);
    const planks = Array.from({ length: rows }, () => ({ tone: 0.86 + r() * 0.22, off: r(), len: 0.5 + r() * 0.5, hue: r() }));
    const light: RGB = [214, 168, 120];
    const dark: RGB = [168, 118, 76];
    return make(N, (x, y) => {
      const row = Math.floor((y / N) * rows);
      const p = planks[row];
      const u = x / N + p.off;
      const seg = Math.floor(u / p.len);
      const along = (u / p.len) % 1;
      const v = ((y / N) * rows) % 1;
      const segTone = 0.94 + ((seg * 7919 + row * 31) % 13) / 100;
      // 木目：横に流れる縞を、ゆらぎでうねらせる
      const w = grain((x / N) * 6, (y / N) * 64) * 3 + v * 9 + p.hue * 10;
      const stripes = 0.5 + 0.5 * Math.sin(w * 3.1);
      let c = mix(light, dark, 0.25 + stripes * 0.35 + (fine((x / N) * 128, (y / N) * 128) - 0.5) * 0.25);
      c = mul(c, p.tone * segTone);
      // 板と板のすき間
      if (v < 0.025 || v > 0.985 || along < 0.004) c = mul(c, 0.55);
      return c;
    });
  });

/** 布（細かい織り目） */
export const fabric = (base: RGB, seed = 1) =>
  cached(`fabric${base.join()}${seed}`, () => {
    const N = 256;
    const n = noise2(seed, 32);
    return make(N, (x, y) => {
      const weave = ((x >> 1) + (y >> 1)) % 2 ? 1.0 : 0.92;
      const k = weave * (0.9 + n((x / N) * 32, (y / N) * 32) * 0.18);
      return mul(base, k);
    });
  });

/** 丸いラグ（同心円の織り模様。circleGeometry の UV に合わせる） */
export const rug = (a: RGB = [240, 222, 204], b: RGB = [232, 208, 188], edge: RGB = [196, 150, 126]) =>
  cached(`rug${a.join()}${b.join()}${edge.join()}`, () => {
    const N = 512;
    const n = noise2(9, 64);
    return make(
      N,
      (x, y) => {
        const dx = x / N - 0.5;
        const dy = y / N - 0.5;
        const rr = Math.hypot(dx, dy) * 2;
        // 太めの同心円の帯と、ふちの濃い縁取り
        const band = Math.floor(rr * 6) % 2;
        let c = band ? a : b;
        if (rr > 0.84 && rr < 0.92) c = edge;
        // 織り目は細かすぎると縞（モアレ）になるので、ゆるいムラにとどめる
        const k = 0.94 + n((x / N) * 64, (y / N) * 64) * 0.1;
        return mul(c, k);
      },
      { repeat: false },
    );
  });

/** 壁（しっくいのような、ごく弱いムラ） */
export const plaster = (base: RGB) =>
  cached(`plaster${base.join()}`, () => {
    const N = 256;
    const n = noise2(21, 16);
    const f = noise2(22, 64);
    return make(N, (x, y) => mul(base, 0.96 + n((x / N) * 16, (y / N) * 16) * 0.05 + f((x / N) * 64, (y / N) * 64) * 0.025));
  });

/** 窓の外（空と、遠くの木） */
export const windowView = (night: boolean) =>
  cached(`view${night}`, () => {
    const N = 256;
    const n = noise2(31, 16);
    const top: RGB = night ? [24, 34, 82] : [138, 196, 246];
    const bottom: RGB = night ? [58, 62, 120] : [222, 240, 255];
    const tree: RGB = night ? [22, 30, 46] : [120, 170, 110];
    return make(
      N,
      (x, y) => {
        const v = y / N; // 0 が下
        let c = mix(bottom, top, v);
        const h = 0.22 + n((x / N) * 8, 0.5) * 0.22;
        if (v < h) c = mul(tree, 0.85 + n((x / N) * 16, v * 16) * 0.3);
        if (night && v > 0.4 && (x * 7919 + y * 104729) % 997 === 0) c = [255, 250, 220];
        return c;
      },
      { repeat: false },
    );
  });

/** テニスボール（黄緑の起毛と白い縫い目。球の UV に合わせる） */
export const tennisBall = () =>
  cached("ball", () => {
    const N = 256;
    const n = noise2(41, 64);
    const felt: RGB = [214, 226, 70];
    return make(N, (x, y) => {
      const lon = (x / N) * Math.PI * 2;
      const lat = (y / N - 0.5) * Math.PI;
      // 縫い目：経度で上下にうねる曲線
      const seam = 0.75 * Math.sin(2 * lon) * Math.cos(lat * 0.2);
      const d = Math.abs(lat - seam * 0.85);
      const c = d < 0.06 ? ([240, 240, 228] as RGB) : mul(felt, 0.86 + n((x / N) * 64, (y / N) * 64) * 0.24);
      return c;
    });
  });

/** 影（中心が濃く、ふちが消える丸）。犬の足元に置いて接地感を出す */
export const blobShadow = () =>
  cached("blob", () =>
    make(
      128,
      (x, y) => {
        const d = Math.hypot(x / 128 - 0.5, y / 128 - 0.5) * 2;
        const a = Math.max(0, 1 - d) ** 1.6;
        return [0, 0, 0, a * 255];
      },
      { repeat: false, srgb: false },
    ),
  );

/** 葉っぱ（葉脈入り） */
export const leaf = () =>
  cached("leaf", () => {
    const N = 128;
    const base: RGB = [70, 128, 72];
    return make(N, (x, y) => {
      const u = x / N - 0.5;
      const v = y / N;
      const vein = Math.abs(u) < 0.012 || Math.abs(Math.abs(u) - (v % 0.18) * 0.9) < 0.008 ? 1.25 : 1;
      return mul(base, (0.85 + v * 0.25) * vein);
    });
  });

/**
 * 毛の生え方（1画素が1本の毛。値が大きいほど長い毛）。
 * 毛皮の殻（シェル）を重ねて描くときに、各層でこの値より低い所を抜いて、毛の束に見せる。
 */
export const furStrands = () =>
  cached("fur", () => {
    const N = 256;
    const r = rng(77);
    const data = new Uint8Array(N * N * 4);
    for (let i = 0; i < N * N; i++) {
      const v = r() ** 0.7 * 255;
      data[i * 4] = data[i * 4 + 1] = data[i * 4 + 2] = v;
      data[i * 4 + 3] = 255;
    }
    const tex = new THREE.DataTexture(data, N, N, THREE.RGBAFormat);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.magFilter = THREE.NearestFilter;
    // ミップマップを使わない。斜めから見ると縮小した（平均した）毛の模様が使われ、
    // 毛がまとめて抜けたり残ったりして、平たい鱗のような塊に見えていた
    tex.minFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    tex.needsUpdate = true;
    return tex;
  });

/** 芝生（明るさのムラと、細かい草の筋） */
export const grass = (tone: "park" | "run" = "park") =>
  cached(`grass${tone}`, () => {
    const N = 256;
    const n = noise2(41, 8);
    const f = noise2(42, 64);
    const r = rng(43);
    const a: RGB = tone === "park" ? [104, 150, 72] : [118, 170, 78];
    const b: RGB = tone === "park" ? [140, 176, 92] : [152, 196, 96];
    return make(N, (x, y) => {
      const k = n((x / N) * 8, (y / N) * 8);
      const blade = f((x / N) * 64, (y / N) * 64) * 0.5 + r() * 0.12;
      return mul(mix(a, b, k), 0.86 + blade * 0.3);
    });
  });

/** 土の小道 */
export const dirt = () =>
  cached("dirt", () => {
    const N = 128;
    const n = noise2(51, 16);
    const r = rng(52);
    return make(N, (x, y) => mul([196, 160, 116], 0.88 + n((x / N) * 16, (y / N) * 16) * 0.16 + r() * 0.06));
  });

/** 砂浜（細かい粒と、ゆるい風紋） */
export const sand = () =>
  cached("sand", () => {
    const N = 256;
    const n = noise2(61, 16);
    const r = rng(62);
    return make(N, (x, y) => {
      const ripple = Math.sin((y / N) * Math.PI * 2 * 10 + n((x / N) * 16, (y / N) * 16) * 4) * 0.03;
      return mul([236, 214, 172], 0.92 + ripple + n((x / N) * 16, (y / N) * 16) * 0.08 + r() * 0.06);
    });
  });

/** 海（さざ波の明るい筋） */
export const sea = () =>
  cached("sea", () => {
    const N = 256;
    const n = noise2(71, 16);
    return make(N, (x, y) => {
      const v = n((x / N) * 16, (y / N) * 16);
      const glint = v > 0.78 ? 1.25 : 1;
      return mul(mix([46, 134, 186], [92, 184, 214], v), glint);
    });
  });
