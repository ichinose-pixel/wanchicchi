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
