import Svg, { Circle, Ellipse, Path, Rect } from "react-native-svg";
import type { ActionId } from "../lib/game";

/** アクションボタン用の小さなアイコン */
export function ActionIcon({ id, size = 34 }: { id: ActionId | "album" | "settings"; size?: number }) {
  const p = { width: size, height: size, viewBox: "0 0 40 40" };
  switch (id) {
    case "feed":
      return (
        <Svg {...p}>
          <Ellipse cx={20} cy={17} rx={13} ry={4} fill="#B86A3C" />
          <Circle cx={15} cy={15} r={3} fill="#8B4A26" />
          <Circle cx={21} cy={14} r={3} fill="#8B4A26" />
          <Circle cx={26} cy={16} r={2.6} fill="#8B4A26" />
          <Path d="M5 18 h30 l-4 12 a3 3 0 0 1 -3 2 h-16 a3 3 0 0 1 -3 -2 z" fill="#FF7A59" />
        </Svg>
      );
    case "play":
      return (
        <Svg {...p}>
          <Circle cx={20} cy={20} r={13} fill="#FFC93C" />
          <Path d="M9 14 q11 6 22 0 M9 26 q11 -6 22 0" stroke="#fff" strokeWidth={2.6} fill="none" />
        </Svg>
      );
    case "walk":
      return (
        <Svg {...p}>
          <Ellipse cx={20} cy={25} rx={8} ry={7} fill="#7A4A2A" />
          <Ellipse cx={10} cy={16} rx={3.6} ry={4.6} fill="#7A4A2A" />
          <Ellipse cx={17} cy={10} rx={3.6} ry={4.6} fill="#7A4A2A" />
          <Ellipse cx={24} cy={10} rx={3.6} ry={4.6} fill="#7A4A2A" />
          <Ellipse cx={31} cy={16} rx={3.6} ry={4.6} fill="#7A4A2A" />
        </Svg>
      );
    case "bath":
      return (
        <Svg {...p}>
          <Circle cx={15} cy={22} r={9} fill="#9ED8FF" stroke="#4FB3E8" strokeWidth={2} />
          <Circle cx={27} cy={13} r={6} fill="#CDEBFF" stroke="#4FB3E8" strokeWidth={2} />
          <Circle cx={29} cy={28} r={4} fill="#CDEBFF" stroke="#4FB3E8" strokeWidth={2} />
          <Circle cx={12} cy={19} r={2} fill="#fff" />
        </Svg>
      );
    case "sleep":
      return (
        <Svg {...p}>
          <Path d="M26 6 a14 14 0 1 0 8 22 a11 11 0 0 1 -8 -22 z" fill="#8C7CF0" />
          <Circle cx={30} cy={10} r={1.6} fill="#FFC93C" />
        </Svg>
      );
    case "pet":
      return (
        <Svg {...p}>
          <Path d="M20 33 C8 24 5 17 9 12 c3.5 -4 8.5 -2.5 11 1.5 c2.5 -4 7.5 -5.5 11 -1.5 c4 5 1 12 -11 21 z" fill="#FF6B8B" />
        </Svg>
      );
    case "treat":
      return (
        <Svg {...p}>
          <Path d="M8 14 a4 4 0 1 1 6 -5 h12 a4 4 0 1 1 6 5 a4 4 0 1 1 -6 5 h-12 a4 4 0 1 1 -6 -5 z" fill="#F2C9A0" stroke="#C98A55" strokeWidth={2} transform="translate(0 6)" />
        </Svg>
      );
    case "settings":
      return (
        <Svg {...p}>
          <Path
            d="M20 6 l3 0 l1 4 a10 10 0 0 1 3 1.6 l3.8 -1.4 l2.2 2.2 l-1.4 3.8 a10 10 0 0 1 1.6 3 l4 1 l0 3 l-4 1 a10 10 0 0 1 -1.6 3 l1.4 3.8 l-2.2 2.2 l-3.8 -1.4 a10 10 0 0 1 -3 1.6 l-1 4 l-3 0 l-1 -4 a10 10 0 0 1 -3 -1.6 l-3.8 1.4 l-2.2 -2.2 l1.4 -3.8 a10 10 0 0 1 -1.6 -3 l-4 -1 l0 -3 l4 -1 a10 10 0 0 1 1.6 -3 l-1.4 -3.8 l2.2 -2.2 l3.8 1.4 a10 10 0 0 1 3 -1.6 z"
            fill="#fff"
            stroke="#3B2A20"
            strokeWidth={2.2}
            strokeLinejoin="round"
            transform="translate(-1.5 -1.5)"
          />
          <Circle cx={20} cy={20} r={4.5} fill="#FF7A59" />
        </Svg>
      );
    case "album":
      return (
        <Svg {...p}>
          <Rect x={7} y={8} width={26} height={24} rx={4} fill="#fff" stroke="#3B2A20" strokeWidth={2.4} />
          <Circle cx={15} cy={16} r={3} fill="#FF7A59" />
          <Path d="M9 29 l8 -8 l5 5 l4 -4 l6 7" stroke="#3B2A20" strokeWidth={2.4} fill="none" strokeLinejoin="round" />
        </Svg>
      );
  }
}

export type UiIconId = "camera" | "trick" | "outfit" | "home" | "outing" | "play" | "shop" | "album" | "menu" | "bone" | "close" | "gacha" | "trophy" | "lock" | "view";

/**
 * 画面の操作用アイコン（線の太さと丸みをそろえた一式）。
 * active のときは塗りをさし色に、そうでないときは線だけにする。
 */
export function UiIcon({ id, size = 26, color = "#3B2A20", active = false }: { id: UiIconId; size?: number; color?: string; active?: boolean }) {
  const p = { width: size, height: size, viewBox: "0 0 40 40" };
  const st = { stroke: color, strokeWidth: 2.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  const fill = active ? "#FF7A59" : "none";
  const soft = active ? "#FFE6DC" : "none";
  switch (id) {
    case "camera":
      return (
        <Svg {...p}>
          <Path d="M7 14 a3 3 0 0 1 3 -3 h4 l2.5 -3.5 h7 l2.5 3.5 h4 a3 3 0 0 1 3 3 v14 a3 3 0 0 1 -3 3 h-20 a3 3 0 0 1 -3 -3 z" fill={soft} {...st} />
          <Circle cx={20} cy={20.5} r={5.5} fill={active ? "#fff" : "none"} {...st} />
          <Circle cx={28.5} cy={15} r={1.3} fill={color} />
        </Svg>
      );
    case "trick":
      return (
        <Svg {...p}>
          <Ellipse cx={20} cy={25} rx={7.5} ry={6.5} fill={fill === "none" ? soft : fill} {...st} />
          <Ellipse cx={10.5} cy={16.5} rx={3} ry={3.8} fill={color} />
          <Ellipse cx={16.5} cy={10.5} rx={3} ry={3.8} fill={color} />
          <Ellipse cx={23.5} cy={10.5} rx={3} ry={3.8} fill={color} />
          <Ellipse cx={29.5} cy={16.5} rx={3} ry={3.8} fill={color} />
        </Svg>
      );
    case "outfit":
      return (
        <Svg {...p}>
          <Path d="M8 12 q12 6 24 0 l-3 7 q-9 4 -18 0 z" fill={fill === "none" ? soft : fill} {...st} />
          <Path d="M13 19 l7 13 l7 -13" fill={fill === "none" ? soft : fill} {...st} />
          <Circle cx={20} cy={24} r={1.6} fill={color} />
        </Svg>
      );
    case "home":
      return (
        <Svg {...p}>
          <Path d="M7 19 l13 -11 l13 11 v12 a2 2 0 0 1 -2 2 h-22 a2 2 0 0 1 -2 -2 z" fill={soft} {...st} />
          <Path d="M17 33 v-8 a3 3 0 0 1 6 0 v8" fill={fill} {...st} />
        </Svg>
      );
    case "outing":
      return (
        <Svg {...p}>
          <Path d="M20 6 l9 12 h-5 l7 9 h-22 l7 -9 h-5 z" fill={active ? "#7CCB6B" : "none"} {...st} />
          <Path d="M20 27 v7" {...st} />
          <Path d="M6 34 h28" {...st} />
        </Svg>
      );
    case "play":
      return (
        <Svg {...p}>
          <Circle cx={20} cy={20} r={12} fill={active ? "#FFC93C" : "none"} {...st} />
          <Path d="M9.5 14.5 q10.5 6 21 0 M9.5 25.5 q10.5 -6 21 0" fill="none" {...st} />
        </Svg>
      );
    case "shop":
      return (
        <Svg {...p}>
          <Path d="M8 14 h24 l-2 17 a3 3 0 0 1 -3 3 h-14 a3 3 0 0 1 -3 -3 z" fill={fill === "none" ? soft : fill} {...st} />
          <Path d="M14 17 v-5 a6 6 0 0 1 12 0 v5" fill="none" {...st} />
        </Svg>
      );
    case "album":
      return (
        <Svg {...p}>
          <Rect x={7} y={8} width={26} height={24} rx={4} fill={soft} {...st} />
          <Circle cx={15} cy={16} r={2.8} fill={active ? "#FF7A59" : color} />
          <Path d="M9 29 l8 -8 l5 5 l4 -4 l6 7" fill="none" {...st} />
        </Svg>
      );
    case "view":
      // 見え方（ズーム・見おろす角度）：四すみの枠と、まん中の虫めがね
      return (
        <Svg {...p}>
          <Path d="M8 14 v-6 h6 M26 8 h6 v6 M32 26 v6 h-6 M14 32 h-6 v-6" fill="none" {...st} />
          <Circle cx={19} cy={19} r={5.5} fill={soft} {...st} />
          <Path d="M23 23 l4.5 4.5" {...st} />
        </Svg>
      );
    case "menu":
      return (
        <Svg {...p}>
          <Path d="M10 13 h20 M10 20 h20 M10 27 h20" {...st} />
        </Svg>
      );
    case "bone":
      return (
        <Svg {...p}>
          <Path
            d="M11 15 a4.5 4.5 0 1 1 4 -5.5 l10 0 a4.5 4.5 0 1 1 4 5.5 a4.5 4.5 0 1 1 -4 5.5 l-10 0 a4.5 4.5 0 1 1 -4 -5.5 z"
            fill="#FFF6E6"
            stroke="#C98A55"
            strokeWidth={2.4}
            strokeLinejoin="round"
            transform="translate(0 5)"
          />
        </Svg>
      );
    case "close":
      return (
        <Svg {...p}>
          <Path d="M12 12 l16 16 M28 12 l-16 16" {...st} />
        </Svg>
      );
    case "gacha":
      return (
        <Svg {...p}>
          <Circle cx={20} cy={16} r={10} fill={active ? "#BFE3FF" : soft} {...st} />
          <Path d="M10 16 h20" {...st} />
          <Rect x={11} y={26} width={18} height={8} rx={2} fill={fill === "none" ? soft : fill} {...st} />
          <Circle cx={20} cy={30} r={1.6} fill={color} />
        </Svg>
      );
    case "trophy":
      return (
        <Svg {...p}>
          <Path d="M13 8 h14 v7 a7 7 0 0 1 -14 0 z" fill={active ? "#FFB627" : soft} {...st} />
          <Path d="M13 11 h-4 a4 4 0 0 0 4 6 M27 11 h4 a4 4 0 0 1 -4 6" fill="none" {...st} />
          <Path d="M20 22 v5 M14 33 h12 M16 33 v-6 h8 v6" fill="none" {...st} />
        </Svg>
      );
    case "lock":
      return (
        <Svg {...p}>
          <Rect x={10} y={18} width={20} height={15} rx={3} fill={soft} {...st} />
          <Path d="M14 18 v-4 a6 6 0 0 1 12 0 v4" fill="none" {...st} />
        </Svg>
      );
  }
}
