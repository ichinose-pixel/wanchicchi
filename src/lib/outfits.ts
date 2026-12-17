/**
 * 首輪とバンダナ。ガチャや課金ではなく、なかよし度と記念日で増える。
 */
export type OutfitKind = "collar" | "bandana";
export type Outfit = { id: string; kind: OutfitKind; label: string; color: string; accent?: string; bond: number };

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
];

export const outfitById = (id: string | null | undefined) => OUTFITS.find((o) => o.id === id) ?? null;
export const unlocked = (bond: number) => OUTFITS.filter((o) => bond >= o.bond);
