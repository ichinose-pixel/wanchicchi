/** 3Dモデル（GLB / 埋め込み glTF）の読み込み */
import { Asset } from "expo-asset";
import { useEffect, useState } from "react";
import { Platform } from "react-native";
import * as THREE from "three";
import { GLTFLoader, type GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";

/** GLB を読み込む（アプリ内のアセットを端末に用意してから読む） */
export function useGltf(model: number, onError?: (e: unknown) => void) {
  const [gltf, setGltf] = useState<GLTF | null>(null);
  useEffect(() => {
    let alive = true;
    (async () => {
      const asset = Asset.fromModule(model);
      await asset.downloadAsync();
      const uri = asset.localUri ?? asset.uri;
      const g = await loadGltf(uri);
      if (alive) setGltf(g);
    })().catch((e) => alive && onError?.(e));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [model]);
  return gltf;
}

/**
 * GLB はそのまま読む。glTF の JSON（バッファを base64 で埋め込んだもの）は、
 * data: URI を通信で読めない環境（ブラウザ版の置き場所など）があるので、手元で GLB に組み直してから読む。
 */
async function loadGltf(uri: string): Promise<GLTF> {
  const loader = new GLTFLoader();
  if (Platform.OS === "web") {
    // テクスチャは <img> で読む（blob: への通信を禁じている環境でも読めるように）
    loader.register((parser) => {
      (parser as unknown as { textureLoader: THREE.Loader }).textureLoader = new THREE.TextureLoader(parser.options.manager);
      return { name: "wanchicchi_img_textures" };
    });
  }
  if (!/\.json(\?|#|$)/.test(uri)) return loader.loadAsync(uri);
  const res = await fetch(uri);
  if (!res.ok) throw new Error(`model ${res.status}`);
  return loader.parseAsync(jsonToGlb(await res.json()), "");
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

