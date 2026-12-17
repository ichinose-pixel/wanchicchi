/**
 * 撮った写真（3Dの部屋で撮影）。端末内だけに保存する。
 * - アプリ：写真の画像ファイルを書類フォルダへ移し、一覧を AsyncStorage に
 * - ブラウザ：画像（data URI）ごと localStorage に（容量が小さいので新しい12枚まで）
 */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { File, Paths } from "expo-file-system";
import { Platform } from "react-native";

/** tag：成長の記録は "growth:<段階>:before|after"。ふつうの写真は付けない */
export type Photo = { id: string; at: number; uri: string; tag?: string };

const KEY = "wanchicchi/photos/v1";
const MAX = Platform.OS === "web" ? 12 : 200;

export async function loadPhotos(): Promise<Photo[]> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    const list = raw ? (JSON.parse(raw) as Photo[]) : [];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

/** 撮った画像（ブラウザは data URI、アプリは一時ファイルの URI）を保存する */
export async function savePhoto(uri: string, at = Date.now(), tag?: string): Promise<Photo[]> {
  const id = `${at}${tag ? `-${tag.replace(/[^a-z0-9]/gi, "")}` : ""}`;
  let kept = uri;
  if (Platform.OS !== "web" && !uri.startsWith("data:")) {
    const dest = new File(Paths.document, `photo-${id}.jpg`);
    new File(uri).copy(dest);
    kept = dest.uri;
  }
  const list: Photo[] = [{ id, at, uri: kept, ...(tag ? { tag } : {}) }, ...(await loadPhotos()).filter((p) => !tag || p.tag !== tag)];
  // 成長の記録は消さない。ふつうの写真だけ、古いものから減らす
  const plain = list.filter((p) => !p.tag);
  const removed = plain.slice(MAX);
  const next = list.filter((p) => !removed.includes(p));
  await write(next);
  removed.forEach(removeFile);
  return next;
}

export async function deletePhoto(id: string): Promise<Photo[]> {
  const list = await loadPhotos();
  const next = list.filter((p) => p.id !== id);
  await write(next);
  list.filter((p) => p.id === id).forEach(removeFile);
  return next;
}

export async function clearPhotos() {
  (await loadPhotos()).forEach(removeFile);
  await AsyncStorage.removeItem(KEY);
}

async function write(list: Photo[]) {
  try {
    await AsyncStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    // ブラウザの保存容量があふれたら、古いものから減らして入れ直す
    const plain = list.filter((p) => !p.tag);
    if (plain.length > 0) {
      const drop = new Set(plain.slice(Math.ceil(plain.length / 2)).map((p) => p.id));
      if (!drop.size) drop.add(plain[0].id);
      await write(list.filter((p) => !drop.has(p.id)));
    }
  }
}

function removeFile(p: Photo) {
  if (Platform.OS === "web" || p.uri.startsWith("data:")) return;
  try {
    new File(p.uri).delete();
  } catch {
    // すでにない
  }
}
