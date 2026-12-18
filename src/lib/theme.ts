/**
 * 見た目の決まりごと。色・角の丸み・影・文字の大きさは、ここの値だけを使う。
 * トーン：あたたかいクリーム色の部屋に、コーラル（さし色）とこげ茶（文字）。
 */
export const C = {
  bg: "#FFF4E4",
  card: "#FFFFFF",
  ink: "#3B2A20",
  sub: "#8A7366",
  line: "#F0DFCB",
  accent: "#FF7A59",
  accentDark: "#E85E3D",
  accentSoft: "#FFE6DC",
  gold: "#FFB627",
  goldSoft: "#FFF1CF",
  mint: "#2FB98F",
  sky: "#BFE3FF",
  wall: "#FFE7C7",
  floor: "#E9B98A",
  hunger: "#FF9F43",
  happy: "#FF6B8B",
  clean: "#4FB3E8",
  energy: "#8C7CF0",
  scrim: "rgba(59,42,32,0.45)",
  /** 3Dの上に置く文字のかげ（枠のかわりに、文字そのものを読みやすくする） */
  glow: "rgba(255,248,238,0.95)",
};

/**
 * 角の丸み。丸めすぎると子どもっぽく見えるので、控えめにする。
 * 枠は「本当に必要なところ」だけ。区切りは、なるべく余白と細い線（HAIR）で。
 */
export const R = { s: 6, m: 10, l: 14, xl: 18 };
export const HAIR = "rgba(59,42,32,0.12)";

/** 文字の大きさ（見出し・本文・小さな注記） */
export const T = { h1: 26, h2: 20, h3: 17, body: 15, small: 13, tiny: 11 };

/** 浮いて見える板の影（iOS / Android / web 共通） */
export const SHADOW = { boxShadow: "0px 6px 18px rgba(122, 74, 42, 0.14)" } as const;
export const SHADOW_S = { boxShadow: "0px 3px 8px rgba(122, 74, 42, 0.12)" } as const;
