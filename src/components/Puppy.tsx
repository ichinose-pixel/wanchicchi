import { memo, useEffect, useState } from "react";
import Svg, { Circle, ClipPath, Defs, Ellipse, G, Path, Rect, Text as SvgText } from "react-native-svg";
import { luminance, shade } from "../lib/color";
import type { DogTraits, Mood, Stage } from "../lib/types";

type Props = {
  traits: DogTraits;
  stage?: Stage;
  mood?: Mood;
  size?: number;
  /** 一意な id（同じ画面に複数描くときの clipPath 衝突防止） */
  uid?: string;
};

/** 成長段階ごとの体の比率（あかちゃんほど頭が大きい） */
const DIM = [
  { head: 47, bodyRx: 31, bodyRy: 27, leg: 13 },
  { head: 44, bodyRx: 36, bodyRy: 32, leg: 17 },
  { head: 41, bodyRx: 41, bodyRy: 37, leg: 21 },
  { head: 38, bodyRx: 45, bodyRy: 41, leg: 25 },
];

function PuppyImpl({ traits: t, stage = 1, mood = "normal", size = 220, uid = "p" }: Props) {
  const [blink, setBlink] = useState(false);
  const [wag, setWag] = useState(false);

  useEffect(() => {
    if (mood === "sleeping") return;
    let timer: ReturnType<typeof setTimeout>;
    const loop = () => {
      timer = setTimeout(() => {
        setBlink(true);
        setTimeout(() => setBlink(false), 140);
        loop();
      }, 2500 + Math.random() * 2500);
    };
    loop();
    return () => clearTimeout(timer);
  }, [mood]);

  useEffect(() => {
    if (mood !== "happy" && mood !== "normal") return;
    const id = setInterval(() => setWag((w) => !w), mood === "happy" ? 220 : 600);
    return () => clearInterval(id);
  }, [mood]);

  const d = DIM[stage];
  const cx = 100;
  const bodyCy = 200 - d.bodyRy - d.leg * 0.4;
  const headR = d.head;
  const hrx = headR * 1.08;
  const hry = headR * 0.92;
  const hcy = bodyCy - d.bodyRy * 0.72 - headR * 0.55;

  const base = t.coatBase;
  const accent = t.coatAccent;
  const third = t.coatThird;
  const line = luminance(base) > 0.25 ? shade(base, -0.55) : shade(base, -0.7);
  const ink = luminance(base) < 0.2 ? "#0D0907" : line;
  const sw = 2.4;
  const earColor = t.pattern === "tricolor" || t.pattern === "saddle" ? shade(base, -0.05) : shade(base, -0.12);
  const lightPattern = t.pattern === "chest" || t.pattern === "mask" || t.pattern === "tricolor";
  const muzzleColor = lightPattern ? accent : t.pattern === "saddle" ? shade(base, 0.15) : shade(base, 0.28);
  const pawColor = lightPattern ? accent : base;
  const muzzleK = ({ short: 0.82, medium: 1, long: 1.18 } as const)[t.muzzle] * (1 + stage * 0.05);
  const scale = stage >= 2 ? ({ small: 0.92, medium: 1, large: 1.07 } as const)[t.sizeClass] : 1;
  const ids = { body: `${uid}-body`, head: `${uid}-head` };

  // ---- しっぽ ----
  const tx = cx + d.bodyRx * 0.78;
  const ty = bodyCy - d.bodyRy * 0.15;
  const tailAngle = wag ? -14 : 10;
  const tail =
    t.tail === "curled" ? (
      <G>
        <Path d={`M${tx} ${ty} c 6 -22 34 -26 30 -4 c -3 13 -19 12 -17 2`} stroke={line} strokeWidth={13} fill="none" strokeLinecap="round" />
        <Path d={`M${tx} ${ty} c 6 -22 34 -26 30 -4 c -3 13 -19 12 -17 2`} stroke={base} strokeWidth={8.5} fill="none" strokeLinecap="round" />
      </G>
    ) : t.tail === "straight" ? (
      <G rotation={tailAngle} origin={`${tx}, ${ty}`}>
        <Path d={`M${tx - 4} ${ty} Q ${tx + 26} ${ty - 6} ${tx + 32} ${ty - 34}`} stroke={line} strokeWidth={13} fill="none" strokeLinecap="round" />
        <Path d={`M${tx - 4} ${ty} Q ${tx + 26} ${ty - 6} ${tx + 32} ${ty - 34}`} stroke={base} strokeWidth={8.5} fill="none" strokeLinecap="round" />
        {lightPattern && <Circle cx={tx + 32} cy={ty - 34} r={4.2} fill={accent} />}
      </G>
    ) : (
      <G rotation={tailAngle} origin={`${tx}, ${ty}`}>
        <Ellipse cx={tx + 8} cy={ty - 8} rx={9} ry={7} fill={base} stroke={line} strokeWidth={sw} />
      </G>
    );

  // ---- 耳 ----
  const ear = (side: 1 | -1) => {
    const flip = side === 1 ? undefined : `translate(${cx * 2},0) scale(-1,1)`;
    const x0 = cx - hrx;
    if (t.earType === "floppy") {
      const len = 0.95 + stage * 0.08;
      return (
        <G transform={flip} key={side}>
          <Path
            d={`M${cx - hrx * 0.45} ${hcy - hry * 0.85}
                C ${x0 - 14} ${hcy - hry * 0.9}, ${x0 - 20} ${hcy + hry * 0.2 * len}, ${x0 - 4} ${hcy + hry * 0.55 * len}
                C ${x0 + 8} ${hcy + hry * 0.72 * len}, ${x0 + 18} ${hcy + hry * 0.1}, ${cx - hrx * 0.62} ${hcy - hry * 0.5} Z`}
            fill={earColor}
            stroke={line}
            strokeWidth={sw}
            strokeLinejoin="round"
          />
        </G>
      );
    }
    const h = t.earType === "semi" ? 0.36 : 0.56;
    const tipX = cx - hrx * 0.72;
    const tipY = hcy - hry * (0.95 + h);
    return (
      <G transform={flip} key={side}>
        <Path
          d={`M${cx - hrx * 0.95} ${hcy - hry * 0.35}
              Q ${tipX - 8} ${tipY + 8}, ${tipX} ${tipY}
              Q ${tipX + 10} ${tipY + 6}, ${cx - hrx * 0.22} ${hcy - hry * 0.88} Z`}
          fill={earColor}
          stroke={line}
          strokeWidth={sw}
          strokeLinejoin="round"
        />
        <Path
          d={`M${cx - hrx * 0.8} ${hcy - hry * 0.5} Q ${tipX - 2} ${tipY + 14}, ${tipX + 1} ${tipY + 9} Q ${tipX + 8} ${tipY + 14}, ${cx - hrx * 0.38} ${hcy - hry * 0.82} Z`}
          fill="#F4A9A0"
          opacity={0.75}
        />
        {t.earType === "semi" && (
          <Path
            d={`M${tipX - 7} ${tipY + 9} Q ${tipX + 2} ${tipY + 4}, ${tipX + 9} ${tipY + 8} L ${tipX + 2} ${tipY + 20} Z`}
            fill={shade(earColor, -0.12)}
            stroke={line}
            strokeWidth={sw * 0.8}
            strokeLinejoin="round"
          />
        )}
      </G>
    );
  };

  // ---- 目 ----
  const er = headR * (0.12 + (3 - stage) * 0.013);
  const ey = hcy + hry * 0.02;
  const eye = (x: number, key: string) => {
    const closed = blink || mood === "sleeping" || mood === "sleepy";
    if (mood === "happy" && !blink) {
      return <Path key={key} d={`M${x - er} ${ey + er * 0.3} Q ${x} ${ey - er * 1.3} ${x + er} ${ey + er * 0.3}`} stroke={ink} strokeWidth={er * 0.55} fill="none" strokeLinecap="round" />;
    }
    if (closed) {
      return <Path key={key} d={`M${x - er} ${ey} Q ${x} ${ey + er * 0.8} ${x + er} ${ey}`} stroke={ink} strokeWidth={er * 0.45} fill="none" strokeLinecap="round" />;
    }
    return (
      <G key={key}>
        <Ellipse cx={x} cy={ey} rx={er} ry={er * 1.12} fill={t.eyeColor} />
        <Circle cx={x + er * 0.35} cy={ey - er * 0.4} r={er * 0.38} fill="#fff" />
        <Circle cx={x - er * 0.35} cy={ey + er * 0.4} r={er * 0.16} fill="#fff" opacity={0.8} />
        {mood === "sad" && (
          <Path
            d={x < cx ? `M${x - er * 1.2} ${ey - er * 1.6} L ${x + er * 0.8} ${ey - er * 2.3}` : `M${x + er * 1.2} ${ey - er * 1.6} L ${x - er * 0.8} ${ey - er * 2.3}`}
            stroke={ink}
            strokeWidth={er * 0.3}
            strokeLinecap="round"
          />
        )}
      </G>
    );
  };
  const exOff = hrx * 0.4;

  // ---- 口元 ----
  const mcy = hcy + hry * 0.42;
  const mrx = headR * 0.4 * muzzleK;
  const mry = headR * 0.28 * muzzleK;
  const ny = mcy - mry * 0.38;
  const nw = headR * 0.14 * (0.9 + muzzleK * 0.1);
  const mouthY = ny + nw * 0.7;
  const open = mood === "happy";

  // ---- ふわふわ毛 ----
  const tufts = (cxx: number, cyy: number, rx: number, ry: number, from: number, to: number, n: number, r: number, color: string) =>
    Array.from({ length: n }, (_, i) => {
      const a = from + ((to - from) * i) / (n - 1);
      return <Circle key={`${cxx}-${i}-${a}`} cx={cxx + Math.cos(a) * rx} cy={cyy + Math.sin(a) * ry} r={r} fill={color} />;
    });

  const isFluffy = t.fur === "fluffy";
  const isCurly = t.fur === "curly";

  return (
    <Svg width={size} height={size * 1.05} viewBox="0 0 200 210">
      <Defs>
        <ClipPath id={ids.body}>
          <Ellipse cx={cx} cy={bodyCy} rx={d.bodyRx} ry={d.bodyRy} />
        </ClipPath>
        <ClipPath id={ids.head}>
          <Ellipse cx={cx} cy={hcy} rx={hrx} ry={hry} />
        </ClipPath>
      </Defs>
      <Ellipse cx={cx} cy={203} rx={d.bodyRx * 1.25} ry={6} fill="#000" opacity={0.12} />
      <G transform={`translate(${cx * (1 - scale)} ${205 * (1 - scale)}) scale(${scale})`}>
        {tail}

        {/* 後ろ足（おすわり） */}
        {[-1, 1].map((s) => (
          <G key={`hind${s}`}>
            <Ellipse cx={cx + s * d.bodyRx * 0.72} cy={bodyCy + d.bodyRy * 0.55} rx={d.bodyRx * 0.36} ry={d.bodyRy * 0.42} fill={shade(base, -0.06)} stroke={line} strokeWidth={sw} />
            <Ellipse cx={cx + s * d.bodyRx * 0.86} cy={199} rx={d.bodyRx * 0.26} ry={5.5} fill={pawColor} stroke={line} strokeWidth={sw} />
          </G>
        ))}

        {/* 体 */}
        {isCurly && tufts(cx, bodyCy, d.bodyRx * 0.98, d.bodyRy * 0.98, 0, Math.PI * 2, 16, 6.5, base)}
        <Ellipse cx={cx} cy={bodyCy} rx={d.bodyRx} ry={d.bodyRy} fill={base} stroke={isCurly ? "none" : line} strokeWidth={sw} />
        <G clipPath={`url(#${ids.body})`}>
          {(t.pattern === "chest" || t.pattern === "mask" || t.pattern === "tricolor") && (
            <Ellipse cx={cx} cy={bodyCy + d.bodyRy * 0.15} rx={d.bodyRx * 0.48} ry={d.bodyRy * 0.85} fill={accent} />
          )}
          {t.pattern === "saddle" &&
            [-1, 1].map((s) => <Ellipse key={`sd${s}`} cx={cx + s * d.bodyRx * 1.05} cy={bodyCy - d.bodyRy * 0.2} rx={d.bodyRx * 0.55} ry={d.bodyRy * 0.9} fill={accent} />)}
          {t.pattern === "spots" && (
            <>
              <Ellipse cx={cx - d.bodyRx * 0.55} cy={bodyCy - d.bodyRy * 0.1} rx={d.bodyRx * 0.3} ry={d.bodyRy * 0.28} fill={accent} />
              <Circle cx={cx + d.bodyRx * 0.5} cy={bodyCy + d.bodyRy * 0.35} r={d.bodyRx * 0.2} fill={accent} />
              <Circle cx={cx + d.bodyRx * 0.15} cy={bodyCy - d.bodyRy * 0.55} r={d.bodyRx * 0.13} fill={accent} />
            </>
          )}
        </G>

        {/* 前足 */}
        {[-1, 1].map((s) => {
          const lx = cx + s * d.bodyRx * 0.34;
          const w = d.bodyRx * 0.3;
          const top = bodyCy + d.bodyRy * 0.15;
          return (
            <G key={`fore${s}`}>
              <Rect x={lx - w / 2} y={top} width={w} height={201 - top} rx={w / 2} fill={base} stroke={line} strokeWidth={sw} />
              <Rect x={lx - w / 2 + 1.2} y={201 - w * 0.9} width={w - 2.4} height={w * 0.9 - 1.2} rx={(w - 2.4) / 2} fill={pawColor} />
              <Path d={`M${lx - w * 0.15} ${199} v -4 M${lx + w * 0.15} ${199} v -4`} stroke={line} strokeWidth={1.4} strokeLinecap="round" />
            </G>
          );
        })}

        {/* 胸毛 */}
        {isFluffy && tufts(cx, bodyCy - d.bodyRy * 0.55, d.bodyRx * 0.55, d.bodyRy * 0.35, Math.PI * 0.1, Math.PI * 0.9, 7, 7.5, lightPattern ? accent : shade(base, 0.12))}

        {/* 頭 */}
        {t.earType !== "floppy" && [ear(1), ear(-1)]}
        {isFluffy && tufts(cx, hcy + hry * 0.25, hrx * 0.98, hry * 0.72, Math.PI * 0.05, Math.PI * 0.95, 9, 7, base)}
        {isCurly && tufts(cx, hcy, hrx * 0.95, hry * 0.95, Math.PI * 1.05, Math.PI * 1.95, 9, 9, base)}
        <Ellipse cx={cx} cy={hcy} rx={hrx} ry={hry} fill={base} stroke={line} strokeWidth={sw} />
        <G clipPath={`url(#${ids.head})`}>
          {t.pattern === "mask" && (
            <Path
              d={`M${cx - 3.5} ${hcy - hry} L ${cx + 3.5} ${hcy - hry} Q ${cx + 5} ${hcy - hry * 0.2} ${cx + headR * 0.3} ${hcy + hry * 0.2} L ${cx - headR * 0.3} ${hcy + hry * 0.2} Q ${cx - 5} ${hcy - hry * 0.2} ${cx - 3.5} ${hcy - hry} Z`}
              fill={accent}
            />
          )}
          {t.pattern === "tricolor" && <Ellipse cx={cx} cy={mcy + 2} rx={mrx * 1.45} ry={mry * 1.5} fill={third} />}
          {t.pattern === "spots" && <Ellipse cx={cx + exOff} cy={ey} rx={er * 2.4} ry={er * 2.6} fill={accent} />}
          {t.pattern === "saddle" && <Ellipse cx={cx} cy={mcy + 4} rx={mrx * 1.3} ry={mry * 1.4} fill={shade(base, -0.35)} opacity={0.55} />}
        </G>
        {t.earType === "floppy" && [ear(1), ear(-1)]}
        {isCurly && (
          <G>
            {tufts(cx, hcy - hry * 0.78, hrx * 0.5, hry * 0.22, Math.PI, Math.PI * 2, 6, 9, shade(base, 0.08))}
            <Circle cx={cx} cy={hcy - hry * 0.95} r={10} fill={shade(base, 0.08)} />
          </G>
        )}

        {/* まゆ（トライカラー） */}
        {t.pattern === "tricolor" && [-1, 1].map((s) => <Ellipse key={`br${s}`} cx={cx + s * exOff * 0.85} cy={ey - er * 2} rx={er * 0.7} ry={er * 0.45} fill={third} />)}

        {/* ほっぺ */}
        {mood !== "sad" &&
          [-1, 1].map((s) => <Ellipse key={`ck${s}`} cx={cx + s * hrx * 0.62} cy={hcy + hry * 0.38} rx={headR * 0.13} ry={headR * 0.08} fill="#FF8A8A" opacity={mood === "happy" ? 0.5 : 0.28} />)}

        {/* マズル・鼻・口 */}
        <Ellipse cx={cx} cy={mcy} rx={mrx} ry={mry} fill={muzzleColor} />
        <Path d={`M${cx - nw} ${ny - nw * 0.35} Q ${cx} ${ny - nw * 0.7} ${cx + nw} ${ny - nw * 0.35} Q ${cx + nw * 0.6} ${ny + nw * 0.55} ${cx} ${ny + nw * 0.6} Q ${cx - nw * 0.6} ${ny + nw * 0.55} ${cx - nw} ${ny - nw * 0.35} Z`} fill={t.noseColor} />
        <Ellipse cx={cx - nw * 0.3} cy={ny - nw * 0.2} rx={nw * 0.28} ry={nw * 0.16} fill="#fff" opacity={0.55} />
        {open ? (
          <G>
            <Path d={`M${cx - nw * 1.4} ${mouthY + 1} Q ${cx} ${mouthY + nw * 2.6} ${cx + nw * 1.4} ${mouthY + 1} Z`} fill="#7A2B2B" stroke={ink} strokeWidth={1.6} strokeLinejoin="round" />
            <Ellipse cx={cx} cy={mouthY + nw * 1.45} rx={nw * 0.7} ry={nw * 0.55} fill="#FF7B8A" />
          </G>
        ) : (
          <Path
            d={`M${cx} ${ny + nw * 0.6} v ${nw * 0.4} M${cx - nw * 1.1} ${mouthY + 1} Q ${cx - nw * 0.55} ${mouthY + nw * 0.8} ${cx} ${mouthY} Q ${cx + nw * 0.55} ${mouthY + nw * 0.8} ${cx + nw * 1.1} ${mouthY + 1}`}
            stroke={ink}
            strokeWidth={1.8}
            fill="none"
            strokeLinecap="round"
          />
        )}
        {eye(cx - exOff, "l")}
        {eye(cx + exOff, "r")}
      </G>
      {mood === "sleeping" && (
        <G>
          <SvgText x={150} y={58} fontSize={18} fontWeight="bold" fill="#7C8FC4">z</SvgText>
          <SvgText x={162} y={40} fontSize={24} fontWeight="bold" fill="#7C8FC4">Z</SvgText>
        </G>
      )}
    </Svg>
  );
}

export const Puppy = memo(PuppyImpl);
