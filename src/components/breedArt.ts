/**
 * 犬種の紹介画像（写真風。犬種えらびと写真コンテストで使う。768px の正方形、同じような明るい部屋・同じ構図の子犬）。
 * タイトル画面の画像だけは、アプリの3Dの犬を撮ったもの（scripts/render_breeds.cjs）。
 */
import type { ImageSourcePropType } from "react-native";
import type { BreedId } from "../lib/breeds";

export const BREED_ART: Record<BreedId, ImageSourcePropType> = {
  shiba: require("../../assets/breeds/shiba.jpg"),
  poodle: require("../../assets/breeds/poodle.jpg"),
  dachshund: require("../../assets/breeds/dachshund.jpg"),
};

/** タイトル画面の大きな画像 */
export const TITLE_ART: ImageSourcePropType = require("../../assets/breeds/title.jpg");
