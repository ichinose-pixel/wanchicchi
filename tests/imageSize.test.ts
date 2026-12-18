import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { imageSize } from "../src/three/imageSize";

// 端末では GLB の埋め込み画像をファイルに書いて expo-gl に渡すので、縦横はヘッダーから自分で読む（src/three/load.ts）
test("GLB に埋め込まれた画像の縦横を読める", () => {
  const dir = path.join(__dirname, "..", "assets", "models");
  for (const f of readdirSync(dir).filter((x) => x.endsWith(".glb"))) {
    const glb = readFileSync(path.join(dir, f));
    const jsonLen = glb.readUInt32LE(12);
    const json = JSON.parse(glb.subarray(20, 20 + jsonLen).toString("utf8"));
    const bin = 20 + jsonLen + 8;
    for (const im of json.images) {
      const bv = json.bufferViews[im.bufferView];
      const bytes = new Uint8Array(glb.subarray(bin + (bv.byteOffset ?? 0), bin + (bv.byteOffset ?? 0) + bv.byteLength));
      const size = imageSize(bytes);
      if (!size) throw new Error(`${f}: ${im.mimeType} の縦横を読めない`);
      assert.ok([512, 1024, 2048, 4096].includes(size.width) && size.width === size.height, `${f}: ${JSON.stringify(size)}`);
    }
  }
});

test("PNG の縦横を読める・画像でなければ null", () => {
  const png = new Uint8Array(32);
  png.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  new DataView(png.buffer).setUint32(16, 300);
  new DataView(png.buffer).setUint32(20, 200);
  assert.deepEqual(imageSize(png), { width: 300, height: 200 });
  assert.equal(imageSize(new Uint8Array([1, 2, 3, 4, 5, 6])), null);
});
