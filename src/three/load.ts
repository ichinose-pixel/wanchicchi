/** 3Dモデル（GLB / 埋め込み glTF）の読み込み */
import { Asset } from "expo-asset";
import { File, Paths } from "expo-file-system";
import { useEffect, useState } from "react";
import { Platform } from "react-native";
import * as THREE from "three";
import { GLTFLoader, type GLTF, type GLTFParser } from "three/examples/jsm/loaders/GLTFLoader.js";
import { imageSize } from "./imageSize";

/**
 * 読み込み元（端末上の URI、または組み直した GLB）の置き場。
 * 形そのもの（GLTF）は使う側が毛を足したりして書き換えるので、毎回作り直す。
 */
const sources = new Map<number | string, Promise<string | ArrayBuffer>>();

function source(model: number | string): Promise<string | ArrayBuffer> {
  let p = sources.get(model);
  if (!p) {
    p = (async () => {
      // 端末に保存した GLB（写真から作った子）は、ファイルのバイト列を読む（file:// を通信で読まない）
      if (typeof model === "string") {
        if (Platform.OS !== "web" && model.startsWith("file:")) return new File(model).arrayBuffer();
        return model;
      }
      const asset = Asset.fromModule(model);
      await asset.downloadAsync();
      const uri = asset.localUri ?? asset.uri;
      if (!/\.json(\?|#|$)/.test(uri)) return uri;
      const res = await fetch(uri);
      if (!res.ok) throw new Error(`model ${res.status}`);
      return jsonToGlb(await res.json());
    })();
    p.catch(() => sources.delete(model));
    sources.set(model, p);
  }
  return p;
}

/** 先に読んでおく（成長の瞬間の前に、次の段階のモデルを用意する） */
export function preloadModel(model: number | string) {
  source(model).catch(() => {});
}

/**
 * GLB を読み込む。モデルを替えたときは、新しいモデルが読み終わるまで前のモデルを返す
 * （犬が消えないように）。返す key は、いま返しているモデルの元。
 */
export function useGltf<K extends { src: number | string }>(spec: K, onError?: (e: unknown) => void) {
  const [state, setState] = useState<{ gltf: GLTF; spec: K } | null>(null);
  useEffect(() => {
    let alive = true;
    (async () => {
      const src = await source(spec.src);
      const g = await parse(src);
      if (alive) setState({ gltf: g, spec });
    })().catch((e) => alive && onError?.(e));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spec.src]);
  return state;
}

/**
 * GLB はそのまま読む。glTF の JSON（バッファを base64 で埋め込んだもの）は、
 * data: URI を通信で読めない環境（ブラウザ版の置き場所など）があるので、手元で GLB に組み直してから読む。
 */
export function parse(src: string | ArrayBuffer): Promise<GLTF> {
  const loader = new GLTFLoader();
  if (Platform.OS === "web") {
    // テクスチャは <img> で読む（blob: への通信を禁じている環境でも読めるように）
    loader.register((parser) => {
      (parser as unknown as { textureLoader: THREE.Loader }).textureLoader = new THREE.TextureLoader(parser.options.manager);
      return { name: "wanchicchi_img_textures" };
    });
  }
  if (Platform.OS !== "web") loader.register(nativeImages);
  return typeof src === "string" ? loader.loadAsync(src) : loader.parseAsync(src, "");
}

/**
 * 端末（iPhone / Android）での、GLB に埋め込まれた画像（テクスチャ）の読み込み。
 *
 * GLTFLoader は埋め込み画像を Blob → blob URL にして読むが、React Native の Blob は ArrayBuffer を扱えず、
 * react-three-fiber の回避策（Blob をこっそり base64 文字列にして、ネイティブの BlobModule に渡す）を通ることになる。
 * TestFlight 版で、子犬が出る瞬間に BlobModule などの戻り値なしのネイティブ呼び出しの例外で落ちていたため、
 * この経路を使わず、画像のバイト列をそのままキャッシュのファイルに書き、expo-gl にファイルの場所を渡す。
 */
function nativeImages(parser: GLTFParser) {
  const p = parser as GLTFParser & {
    loadImageSource: (sourceIndex: number, loader: THREE.Loader) => Promise<THREE.Texture>;
    sourceCache: Record<number, Promise<THREE.Texture>>;
  };
  const original = p.loadImageSource.bind(p);
  p.loadImageSource = (sourceIndex, loader) => {
    const def = parser.json.images?.[sourceIndex] as { bufferView?: number; mimeType?: string } | undefined;
    if (def?.bufferView === undefined) return original(sourceIndex, loader);
    let pending = p.sourceCache[sourceIndex];
    if (!pending) {
      pending = embeddedImage(parser, def.bufferView, def.mimeType);
      p.sourceCache[sourceIndex] = pending;
    }
    return pending.then((t) => t.clone());
  };
  return { name: "wanchicchi_native_images" };
}

/**
 * expo-gl に「この画像ファイルを貼る」と伝えるテクスチャ（image.data.localUri を expo-gl が読む）。
 * isDataTexture を付けると、three.js は DOM の画像としてではなく data をそのまま texImage2D に渡す。
 * インスタンスに付けると clone() で消えるので、クラスに付ける。
 */
export class NativeImageTexture extends THREE.Texture {
  readonly isDataTexture = true;
}

async function embeddedImage(parser: GLTFParser, bufferView: number, mimeType = "image/jpeg"): Promise<THREE.Texture> {
  const bytes = new Uint8Array((await parser.getDependency("bufferView", bufferView)) as ArrayBuffer);
  const size = imageSize(bytes);
  if (!size) throw new Error(`unsupported image (${mimeType})`);
  const ext = mimeType === "image/png" ? "png" : "jpg";
  const file = new File(Paths.cache, `gltf-${bytes.length}-${checksum(bytes)}.${ext}`);
  if (!file.exists || file.size !== bytes.length) {
    file.create({ overwrite: true });
    await file.write(bytes);
  }
  const tex = new NativeImageTexture();
  tex.image = { data: { localUri: file.uri }, width: size.width, height: size.height };
  tex.needsUpdate = true;
  return tex;
}

/** 同じ画像なら同じファイル名にする（毎回書かない）ための簡単な指紋 */
function checksum(b: Uint8Array): string {
  let h = 2166136261;
  const step = Math.max(1, Math.floor(b.length / 4096));
  for (let i = 0; i < b.length; i += step) h = Math.imul(h ^ b[i], 16777619) >>> 0;
  return h.toString(16);
}

function jsonToGlb(json: { buffers: { uri?: string; byteLength: number }[] }): ArrayBuffer {
  const uri = json.buffers[0].uri ?? "";
  const b64 = uri.slice(uri.indexOf(",") + 1);
  const raw = atob(b64);
  const bin = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) bin[i] = raw.charCodeAt(i);
  json.buffers = [{ byteLength: bin.length }];
  const pad = (n: number) => (n + 3) & ~3;
  const text = new TextEncoder().encode(JSON.stringify(json));
  const jsonLen = pad(text.length);
  const binLen = pad(bin.length);
  const out = new ArrayBuffer(12 + 8 + jsonLen + 8 + binLen);
  const v = new DataView(out);
  const u8 = new Uint8Array(out);
  v.setUint32(0, 0x46546c67, true); // "glTF"
  v.setUint32(4, 2, true);
  v.setUint32(8, out.byteLength, true);
  v.setUint32(12, jsonLen, true);
  v.setUint32(16, 0x4e4f534a, true); // JSON
  u8.set(text, 20);
  u8.fill(0x20, 20 + text.length, 20 + jsonLen);
  const b = 20 + jsonLen;
  v.setUint32(b, binLen, true);
  v.setUint32(b + 4, 0x004e4942, true); // BIN
  u8.set(bin, b + 8);
  return out;
}

