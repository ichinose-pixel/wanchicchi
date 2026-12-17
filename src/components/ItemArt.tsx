/**
 * ショップの品物の絵（おやつ・きせかえ・おへやの物）。色は src/lib/shop.ts の color / accent。
 */
import Svg, { Circle, Ellipse, G, Path, Rect } from "react-native-svg";
import type { ShopItem } from "../lib/shop";

const INK = "#5A3E2E";

export function ItemArt({ item, size = 72 }: { item: Pick<ShopItem, "id" | "kind" | "color" | "accent">; size?: number }) {
  const c = item.color ?? "#E8C9A8";
  const a = item.accent ?? "#FFFFFF";
  const st = { stroke: INK, strokeWidth: 2.2, strokeLinejoin: "round" as const, strokeLinecap: "round" as const };
  return (
    <Svg width={size} height={size} viewBox="0 0 80 80">
      <Ellipse cx={40} cy={68} rx={24} ry={4} fill="rgba(90,62,46,0.12)" />
      {art()}
    </Svg>
  );

  function art() {
    switch (item.id) {
      case "snack-jerky":
        return (
          <G>
            <Path d="M18 50 q4 -22 22 -28 q14 -4 22 4 q-6 4 -10 12 q-6 14 -22 18 q-8 2 -12 -6 z" fill={c} {...st} />
            <Path d="M28 44 q8 -6 12 -14 M36 48 q8 -6 12 -14" fill="none" stroke={a} strokeWidth={2.4} strokeLinecap="round" />
          </G>
        );
      case "snack-imo":
        return (
          <G>
            {[0, 1, 2].map((i) => (
              <Rect key={i} x={18 + i * 15} y={26 + (i % 2) * 4} width={13} height={34} rx={5} fill={c} {...st} />
            ))}
            {[0, 1, 2].map((i) => (
              <Path key={i} d={`M${21 + i * 15} ${34 + (i % 2) * 4} h7 M${21 + i * 15} ${44 + (i % 2) * 4} h7`} stroke={a} strokeWidth={2} strokeLinecap="round" />
            ))}
          </G>
        );
      case "snack-milk":
        return (
          <G>
            <Path d="M28 22 h24 l2 8 v30 a4 4 0 0 1 -4 4 h-20 a4 4 0 0 1 -4 -4 v-30 z" fill={c} {...st} />
            <Rect x={31} y={14} width={18} height={8} rx={2} fill={a} {...st} />
            <Rect x={26} y={38} width={28} height={14} fill={a} opacity={0.85} />
            <Path d="M34 45 q6 -6 12 0" fill="none" stroke="#fff" strokeWidth={2.2} strokeLinecap="round" />
          </G>
        );
      case "snack-cake":
        return (
          <G>
            <Path d="M16 40 h48 v18 a4 4 0 0 1 -4 4 h-40 a4 4 0 0 1 -4 -4 z" fill={c} {...st} />
            <Path d="M16 42 q6 6 12 0 q6 6 12 0 q6 6 12 0 q6 6 12 0" fill="none" stroke={a} strokeWidth={3} strokeLinecap="round" />
            <Path d="M24 40 q0 -14 16 -14 q16 0 16 14" fill="#FFF8F0" {...st} />
            <Path d="M33 28 a4 4 0 1 1 7 -3 a4 4 0 1 1 7 3 l-7 8 z" fill={a} />
            <Rect x={38} y={12} width={4} height={10} rx={1.5} fill="#8FB8DE" {...st} strokeWidth={1.6} />
            <Path d="M40 6 q3 3 0 6 q-3 -3 0 -6 z" fill="#FFB627" />
          </G>
        );
      case "bed-sakura":
      case "bed-mint":
      case "bed-navy":
        return (
          <G>
            <Ellipse cx={40} cy={52} rx={30} ry={14} fill={c} {...st} />
            <Ellipse cx={40} cy={48} rx={20} ry={8} fill={a} {...st} />
            {item.id === "bed-navy"
              ? [
                  [24, 54],
                  [56, 55],
                  [40, 61],
                ].map(([x, y]) => <Path key={x} d={`M${x} ${y - 3} l1 2 2 1 -2 1 -1 2 -1 -2 -2 -1 2 -1 z`} fill={a} />)
              : null}
          </G>
        );
      case "rug-lemon":
      case "rug-sky":
      case "rug-cookie":
        return (
          <G>
            <Ellipse cx={40} cy={50} rx={32} ry={15} fill={a} {...st} />
            <Ellipse cx={40} cy={50} rx={26} ry={11.5} fill={c} />
            <Ellipse cx={40} cy={50} rx={17} ry={7.5} fill="none" stroke={a} strokeWidth={2.4} opacity={0.7} />
            <Ellipse cx={40} cy={50} rx={8} ry={3.5} fill={a} opacity={0.6} />
          </G>
        );
      case "toy-rope":
        return (
          <G>
            <Path d="M22 46 q18 -10 36 0" fill="none" stroke={a} strokeWidth={6} strokeLinecap="round" />
            <Path d="M22 46 q18 -10 36 0" fill="none" stroke={INK} strokeWidth={1.2} strokeDasharray="3 3" />
            <Circle cx={18} cy={48} r={8} fill={a} {...st} />
            <Circle cx={62} cy={48} r={8} fill={c} {...st} />
            <Rect x={34} y={36} width={12} height={8} rx={3} fill={c} {...st} />
          </G>
        );
      case "toy-duck":
        return (
          <G>
            <Path d="M18 46 q0 -10 14 -10 h12 q16 0 16 14 q0 10 -20 10 h-8 q-14 0 -14 -14 z" fill={c} {...st} />
            <Circle cx={52} cy={30} r={11} fill={c} {...st} />
            <Path d="M62 31 l9 1 -9 4 z" fill={a} {...st} />
            <Circle cx={54} cy={27} r={1.8} fill={INK} />
            <Path d="M30 46 q8 6 16 0" fill="none" {...st} />
          </G>
        );
      case "toy-donut":
        return (
          <G>
            <Ellipse cx={40} cy={46} rx={26} ry={16} fill={c} {...st} />
            <Path d="M17 42 q4 -12 23 -12 q19 0 23 12 q-6 6 -12 2 q-6 6 -11 0 q-6 6 -11 0 q-6 4 -12 -2 z" fill={a} {...st} />
            <Ellipse cx={40} cy={44} rx={8} ry={4.5} fill="#FFF4E4" {...st} />
            {[
              [27, 38, "#7FB7E6"],
              [52, 37, "#F6CF45"],
              [44, 34, "#86C8B4"],
            ].map(([x, y, f]) => (
              <Rect key={String(x)} x={x as number} y={y as number} width={4} height={1.8} rx={0.9} fill={f as string} transform={`rotate(30 ${x} ${y})`} />
            ))}
          </G>
        );
    }
    if (item.kind === "outfit") {
      if (item.id.startsWith("bandana")) {
        return (
          <G>
            <Path d="M14 26 h52 l-26 34 z" fill={c} {...st} />
            {[
              [30, 32],
              [44, 32],
              [37, 42],
              [24, 29],
              [56, 29],
            ].map(([x, y]) => (
              <Circle key={`${x}${y}`} cx={x} cy={y} r={2.6} fill={a} />
            ))}
            <Path d="M14 26 q-6 -2 -8 2 M66 26 q6 -2 8 2" fill="none" {...st} />
          </G>
        );
      }
      return (
        <G>
          <Ellipse cx={40} cy={40} rx={24} ry={20} fill="none" stroke={INK} strokeWidth={11} />
          <Ellipse cx={40} cy={40} rx={24} ry={20} fill="none" stroke={c} strokeWidth={7} />
          <Circle cx={40} cy={62} r={6} fill={a} {...st} />
          <Path d="M37 62 h6" stroke={INK} strokeWidth={1.6} />
        </G>
      );
    }
    return <Circle cx={40} cy={40} r={20} fill={c} {...st} />;
  }
}

/** ★の数（ガチャのめずらしさ） */
export function Stars({ n, size = 12 }: { n: 1 | 2 | 3; size?: number }) {
  return (
    <Svg width={size * 3 + 4} height={size} viewBox="0 0 40 12">
      {[0, 1, 2].map((i) => (
        <Path key={i} d={`M${6 + i * 14} 0.8 l1.6 3.6 3.9 0.4 -2.9 2.6 0.8 3.9 -3.4 -2 -3.4 2 0.8 -3.9 -2.9 -2.6 3.9 -0.4 z`} fill={i < n ? "#FFB627" : "#EADCCB"} />
      ))}
    </Svg>
  );
}
