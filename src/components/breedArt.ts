/**
 * 犬種の紹介画像（アプリの3Dの犬をそのまま撮ったもの）。
 * 作り直すときは scripts/render_breeds.cjs（README 参照）。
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
