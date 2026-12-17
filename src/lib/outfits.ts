/**
 * 首輪とバンダナ。ふだんのものは、なかよし度で増える。
 * shop のついたものは、ショップやガチャで「ほね」と交換して手に入れる（src/lib/shop.ts）。
 */
export type OutfitKind = "collar" | "bandana";
export type Outfit = { id: string; kind: OutfitKind; label: string; color: string; accent?: string; bond: number; shop?: true };

export const OUTFITS: Outfit[] = [
  { id: "collar-red", kind: "collar", label: "赤い首輪", color: "#D64541", bond: 0 },
  { id: "collar-navy", kind: "collar", label: "紺の首輪", color: "#2F3E66", bond: 10 },
  { id: "collar-leather", kind: "collar", label: "革の首輪", color: "#8A5A35", bond: 30 },
  { id: "collar-mint", kind: "collar", label: "ミントの首輪", color: "#6FCAB5", bond: 60 },
  { id: "collar-gold", kind: "collar", label: "金の鈴つき首輪", color: "#C9A23A", accent: "#F4D35E", bond: 120 },
  { id: "bandana-red", kind: "bandana", label: "赤いバンダナ", color: "#C8423B", accent: "#FFFFFF", bond: 20 },
  { id: "bandana-denim", kind: "bandana", label: "デニムのバンダナ", color: "#4C6A92", accent: "#E8EEF6", bond: 45 },
  { id: "bandana-sakura", kind: "bandana", label: "さくら色のバンダナ", color: "#F2A7B8", accent: "#FFFFFF", bond: 80 },
  { id: "bandana-yellow", kind: "bandana", label: "きいろのバンダナ", color: "#F2C14E", accent: "#6B4E16", bond: 150 },
  // ショップ・ガチャ
  { id: "collar-pink", kind: "collar", label: "いちごミルクの首輪", color: "#F4A6B8", accent: "#FFFFFF", bond: 0, shop: true },
  { id: "collar-sky", kind: "collar", label: "そら色の首輪", color: "#7FB7E6", accent: "#F4D35E", bond: 0, shop: true },
  { id: "collar-rainbow", kind: "collar", label: "にじ色の首輪", color: "#9B7BD8", accent: "#7FD6C2", bond: 0, shop: true },
  { id: "bandana-check", kind: "bandana", label: "ギンガムのバンダナ", color: "#3F6E5A", accent: "#F3EFE6", bond: 0, shop: true },
  { id: "bandana-sakura2", kind: "bandana", label: "夜桜のバンダナ", color: "#2E2A4F", accent: "#F2A7B8", bond: 0, shop: true },
  { id: "bandana-mikan", kind: "bandana", label: "みかんのバンダナ", color: "#F08A3C", accent: "#4E8B3A", bond: 0, shop: true },
  { id: "bandana-gold", kind: "bandana", label: "きんいろのバンダナ", color: "#C9A23A", accent: "#FFF4C2", bond: 0, shop: true },
];

export const outfitById = (id: string | null | undefined) => OUTFITS.find((o) => o.id === id) ?? null;
export const unlocked = (bond: number) => OUTFITS.filter((o) => !o.shop && bond >= o.bond);
/** 身につけられるか（なかよし度で増えたもの＋ショップで手に入れたもの） */
export const canWear = (o: Outfit, bond: number, owned: string[]) => (o.shop ? owned.includes(o.id) : bond >= o.bond);
