/**
 * 撮った写真（3Dの部屋で撮影）。端末内だけに保存する。
 * - アプリ：写真の画像ファイルを書類フォルダへ移し、一覧を AsyncStorage に
 * - ブラウザ：画像（data URI）ごと localStorage に（容量が小さいので新しい12枚まで）
 */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { File, Paths } from "expo-file-system";
import { Platform } from "react-native";

export type Photo = { id: string; at: number; uri: string };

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
export async function savePhoto(uri: string, at = Date.now()): Promise<Photo[]> {
  const id = `${at}`;
  let kept = uri;
  if (Platform.OS !== "web" && !uri.startsWith("data:")) {
    const dest = new File(Paths.document, `photo-${id}.jpg`);
    new File(uri).copy(dest);
    kept = dest.uri;
  }
  const list = [{ id, at, uri: kept }, ...(await loadPhotos())];
  const removed = list.slice(MAX);
  const next = list.slice(0, MAX);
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
    if (list.length > 1) await write(list.slice(0, Math.ceil(list.length / 2)));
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
