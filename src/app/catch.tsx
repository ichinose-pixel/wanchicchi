/**
 * ミニゲーム「おやつキャッチ」の画面。左右にスワイプする（または画面の左右を押す）と、犬が動く。
 */
import * as Haptics from "expo-haptics";
import { Redirect, router } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { type LayoutChangeEvent, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, Ellipse, G, Path, Rect } from "react-native-svg";
import { UiIcon } from "../components/Icons";
import { Puppy } from "../components/Puppy";
import { Button } from "../components/ui";
import { DOG_Y, DROPS, finishGame, GAME_BONES_DAY, GAME_SECONDS, moveDog, newGame, stepGame, type CatchGame, type DropKind } from "../lib/minigame";
import { useSettings } from "../lib/settings";
import { usePet } from "../lib/store";
import { C, R, SHADOW, SHADOW_S, T } from "../lib/theme";

const native = Platform.OS !== "web";

export default function Catch() {
  const { ready, pet, setPet } = usePet();
  const { settings } = useSettings();
  const inset = useSafeAreaInsets();
  const [game, setGame] = useState<CatchGame | null>(null);
  const [size, setSize] = useState({ w: 360, h: 600 });
  const [end, setEnd] = useState<{ score: number; got: number; best: boolean } | null>(null);
  const gameRef = useRef<CatchGame | null>(null);
  const hold = useRef<number | null>(null);

  // ゲームの時計（画面の描きかえに合わせて進める）
  useEffect(() => {
    if (!game || game.over) return;
    let raf = 0;
    let last = performance.now();
    const tick = (t: number) => {
      const dt = Math.min(0.05, (t - last) / 1000);
      last = t;
      let g = gameRef.current!;
      if (hold.current !== null) g = moveDog(g, g.dogX + hold.current * dt * 1.1);
      const next = stepGame(g, dt);
      if (native && settings.haptics && next.pops.length > g.pops.length) {
        const bad = next.pops[next.pops.length - 1] && !next.pops[next.pops.length - 1].good;
        Haptics.impactAsync(bad ? Haptics.ImpactFeedbackStyle.Heavy : Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      }
      gameRef.current = next;
      setGame(next);
      if (!next.over) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game?.over, !!game]);

  // スワイプ中の指と犬の位置（フックは早期 return より前に置く）
  const drag = useRef<{ x: number; dog: number } | null>(null);

  // 終わったら、ほねに替える
  useEffect(() => {
    if (!game?.over || end || !pet) return;
    const r = finishGame(pet, game.score);
    setPet(r.pet);
    setEnd({ score: game.score, got: r.got, best: r.best });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game?.over]);

  if (!ready) return null;
  if (!pet) return <Redirect href="/" />;

  const start = () => {
    const g = newGame(pet.games.catchBest);
    gameRef.current = g;
    setEnd(null);
    setGame(g);
  };
  const onLayout = (e: LayoutChangeEvent) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height });
  // スワイプで動かす：指が動いたぶんだけ犬も動く（指の真下へ飛ばない）。pageX で測る（locationX は触った子の座標になり、iPhone でずれた）
  const grab = (pageX: number) => {
    if (!gameRef.current) return;
    drag.current = { x: pageX, dog: gameRef.current.dogX };
  };
  const swipe = (pageX: number) => {
    const d = drag.current;
    if (!gameRef.current || !d) return;
    gameRef.current = moveDog(gameRef.current, d.dog + ((pageX - d.x) / size.w) * 1.15);
    // 少しずつ足していく（端で止まったあとや、目が回っている間のあとも、指の向きにすぐ動く）
    drag.current = { x: pageX, dog: gameRef.current.dogX };
  };
  const g = game;
  const dogPx = Math.min(130, size.w * 0.32);

  return (
    <View style={s.root}>
      <View
        style={s.field}
        onLayout={onLayout}
        onStartShouldSetResponder={() => !!g && !g.over}
        onMoveShouldSetResponder={() => !!g && !g.over}
        onResponderTerminationRequest={() => false}
        onResponderGrant={(e) => grab(e.nativeEvent.pageX)}
        onResponderMove={(e) => swipe(e.nativeEvent.pageX)}
        onResponderRelease={() => (drag.current = null)}
        onResponderTerminate={() => (drag.current = null)}
      >
        <Backdrop w={size.w} h={size.h} />
        {g?.drops.map((d) => (
          <View key={d.id} pointerEvents="none" style={[s.drop, { left: d.x * size.w - 22, top: d.y * size.h - 22, transform: [{ rotate: `${d.spin}rad` }] }]}>
            <DropArt kind={d.kind} />
          </View>
        ))}
        <View pointerEvents="none" style={[s.dog, { width: dogPx, left: (g?.dogX ?? 0.5) * size.w - dogPx / 2, top: DOG_Y * size.h - dogPx * 0.42, transform: [{ rotate: g?.dizzy ? `${Math.sin(g.t * 30) * 8}deg` : "0deg" }] }]}>
          <Puppy traits={pet.traits} stage={pet.stage} mood={g?.dizzy ? "sad" : "happy"} size={dogPx} uid="catch" />
          {g?.dizzy ? <Text style={s.dizzy}>@ @</Text> : null}
        </View>
        {g?.pops.map((p) => (
          <Text key={`p${p.id}`} pointerEvents="none" style={[s.pop, p.good ? s.popGood : s.popBad, { left: p.x * size.w - 60, top: (p.y - p.t * 0.08) * size.h, opacity: 1 - p.t / 0.9 }]}>
            {p.text}
          </Text>
        ))}

        {/* 上：点数と残り時間 */}
        <View style={[s.top, { paddingTop: inset.top + 8 }]} pointerEvents="box-none">
          <Pressable onPress={() => router.back()} style={s.close} accessibilityRole="button" accessibilityLabel="やめる">
            <UiIcon id="close" size={22} />
          </Pressable>
          <View style={s.score}>
            <Text style={s.scoreLabel}>スコア</Text>
            <Text style={s.scoreNum}>{g?.score ?? 0}</Text>
            {g && g.combo >= 5 ? <Text style={s.combo}>{g.combo}れんぞく！</Text> : null}
          </View>
          <View style={s.timeBox}>
            <Text style={s.time}>{Math.ceil(GAME_SECONDS - (g?.t ?? 0))}</Text>
          </View>
        </View>
        {g ? (
          <View style={[s.timeBar, { top: inset.top + 64 }]} pointerEvents="none">
            <View style={[s.timeFill, { width: `${100 - ((g.t ?? 0) / GAME_SECONDS) * 100}%` }]} />
          </View>
        ) : null}

        {/* 画面の左右を押しても動ける */}
        {g && !g.over ? (
          <View style={[s.pads, { bottom: inset.bottom + 10 }]}>
            {[-1, 1].map((dir) => (
              <Pressable key={dir} onPressIn={() => (hold.current = dir)} onPressOut={() => (hold.current = null)} style={s.pad} accessibilityRole="button" accessibilityLabel={dir < 0 ? "ひだりへ" : "みぎへ"}>
                <Text style={s.padText}>{dir < 0 ? "◀" : "▶"}</Text>
              </Pressable>
            ))}
          </View>
        ) : null}
      </View>

      {/* はじめる前と、終わったあと */}
      {!g || end ? (
        <View style={s.overlay}>
          <View style={s.panel}>
            {end ? (
              <>
                <Text style={s.kicker}>{end.best ? "ベスト更新！" : "おつかれさま"}</Text>
                <Text style={s.bigScore}>{end.score}点</Text>
                <View style={s.gotRow}>
                  <UiIcon id="bone" size={26} />
                  <Text style={s.gotText}>+{end.got}</Text>
                </View>
                <Text style={s.note}>{end.got === 0 && end.score > 0 ? `今日のほねは上限（${GAME_BONES_DAY}）に届きました。あそぶのは何回でもできます。` : `ベスト ${Math.max(end.score, pet.games.catchBest)}点`}</Text>
              </>
            ) : (
              <>
                <Text style={s.kicker}>ミニゲーム</Text>
                <Text style={s.panelH}>おやつキャッチ</Text>
                <View style={s.legend}>
                  {(["bone", "jerky", "gold"] as DropKind[]).map((k) => (
                    <View key={k} style={s.legendItem}>
                      <DropArt kind={k} size={34} />
                      <Text style={s.legendText}>+{DROPS[k].points}</Text>
                    </View>
                  ))}
                  {(["choco", "onion", "grape"] as DropKind[]).map((k) => (
                    <View key={k} style={s.legendItem}>
                      <DropArt kind={k} size={34} />
                      <Text style={[s.legendText, { color: C.accentDark }]}>ダメ</Text>
                    </View>
                  ))}
                </View>
                <Text style={s.note}>画面を左右にスワイプして{pet.name}を動かし、落ちてくるおやつを受けとめよう。犬が食べてはいけないものはよけてね。{GAME_SECONDS}秒勝負。</Text>
              </>
            )}
            <Button label={end ? "もう一回" : "スタート"} style={{ alignSelf: "stretch" }} onPress={start} />
            <Button label="もどる" kind="ghost" style={{ alignSelf: "stretch" }} onPress={() => router.back()} />
          </View>
        </View>
      ) : null}
    </View>
  );
}

/** 背景：あたたかい空と床 */
function Backdrop({ w, h }: { w: number; h: number }) {
  return (
    <Svg width={w} height={h} style={StyleSheet.absoluteFill}>
      <Rect width={w} height={h} fill="#FFF1D6" />
      <Rect y={h * 0.6} width={w} height={h * 0.4} fill="#FFE6BE" />
      {[0.15, 0.45, 0.8].map((x, i) => (
        <Ellipse key={x} cx={w * x} cy={h * (0.18 + i * 0.07)} rx={46} ry={16} fill="#FFFFFF" opacity={0.75} />
      ))}
      <Rect y={h * 0.9} width={w} height={h * 0.1} fill="#E9B98A" />
      <Rect y={h * 0.9} width={w} height={4} fill="#D9A574" />
    </Svg>
  );
}

/** 落ちてくるもの */
export function DropArt({ kind, size = 44 }: { kind: DropKind; size?: number }) {
  const st = { stroke: "#5A3E2E", strokeWidth: 2.2, strokeLinejoin: "round" as const };
  return (
    <Svg width={size} height={size} viewBox="0 0 44 44">
      {kind === "bone" || kind === "gold" ? (
        <Path
          d="M10 18 a5 5 0 1 1 4.5 -6 h15 a5 5 0 1 1 4.5 6 a5 5 0 1 1 -4.5 6 h-15 a5 5 0 1 1 -4.5 -6 z"
          fill={kind === "gold" ? "#FFC93C" : "#FFF6E6"}
          stroke={kind === "gold" ? "#C98A1A" : "#C98A55"}
          strokeWidth={2.4}
          transform="translate(0 4)"
        />
      ) : null}
      {kind === "gold" ? <Path d="M34 6 l1.4 3 3 1.4 -3 1.4 -1.4 3 -1.4 -3 -3 -1.4 3 -1.4 z" fill="#FFF" /> : null}
      {kind === "jerky" ? (
        <G>
          <Path d="M8 30 q2 -16 16 -20 q10 -2 14 3 q-4 3 -7 9 q-4 10 -16 12 q-6 1 -7 -4 z" fill="#C9784A" {...st} />
          <Path d="M15 26 q6 -4 9 -10 M21 29 q6 -4 9 -10" stroke="#F3D2A8" strokeWidth={2} fill="none" strokeLinecap="round" />
        </G>
      ) : null}
      {kind === "choco" ? (
        <G>
          <Rect x={9} y={8} width={26} height={30} rx={3} fill="#6B3E26" {...st} />
          <Path d="M9 18 h26 M9 28 h26 M22 8 v30" stroke="#8A5536" strokeWidth={2} />
          <Path d="M9 26 l26 -12 v24 h-26 z" fill="#D64541" opacity={0.85} />
        </G>
      ) : null}
      {kind === "onion" ? (
        <G>
          <Path d="M22 8 q14 10 12 22 q-2 8 -12 8 q-10 0 -12 -8 q-2 -12 12 -22 z" fill="#E7D3F2" {...st} />
          <Path d="M22 8 q-4 14 0 30 M22 8 q4 14 0 30" stroke="#B48BCB" strokeWidth={1.6} fill="none" />
          <Path d="M22 8 l-2 -5 M22 8 l3 -5" stroke="#7FA65A" strokeWidth={2.4} strokeLinecap="round" />
        </G>
      ) : null}
      {kind === "grape" ? (
        <G>
          {[
            [16, 16],
            [26, 16],
            [21, 24],
            [11, 24],
            [31, 24],
            [16, 32],
            [26, 32],
            [21, 39],
          ].map(([x, y]) => (
            <Circle key={`${x}${y}`} cx={x} cy={y - 2} r={5.4} fill="#8C5BC0" {...st} strokeWidth={1.6} />
          ))}
          <Path d="M21 10 l2 -6 M23 6 q6 -2 8 2" stroke="#7FA65A" strokeWidth={2.4} fill="none" strokeLinecap="round" />
        </G>
      ) : null}
      {!DROPS[kind].good ? (
        <G>
          <Circle cx={36} cy={36} r={7} fill="#fff" stroke="#E85E3D" strokeWidth={2.4} />
          <Path d="M31 41 l10 -10" stroke="#E85E3D" strokeWidth={2.4} />
        </G>
      ) : null}
    </Svg>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#FFF1D6" },
  field: { flex: 1, overflow: "hidden" },
  drop: { position: "absolute", width: 44, height: 44 },
  dog: { position: "absolute", alignItems: "center" },
  dizzy: { position: "absolute", top: 4, fontSize: 18, fontWeight: "900", color: C.accentDark },
  pop: { position: "absolute", width: 120, textAlign: "center", fontSize: T.h3, fontWeight: "900" },
  popGood: { color: C.mint, textShadowColor: "#fff", textShadowRadius: 4 },
  popBad: { color: C.accentDark, fontSize: T.body, textShadowColor: "#fff", textShadowRadius: 4 },
  top: { position: "absolute", left: 0, right: 0, top: 0, flexDirection: "row", alignItems: "center", paddingHorizontal: 14, gap: 10 },
  close: { width: 44, height: 44, borderRadius: 22, backgroundColor: "rgba(255,255,255,0.94)", alignItems: "center", justifyContent: "center", ...SHADOW_S },
  score: { flex: 1, flexDirection: "row", alignItems: "baseline", gap: 8, backgroundColor: "rgba(255,255,255,0.94)", borderRadius: R.l, paddingHorizontal: 16, height: 48, ...SHADOW_S, paddingTop: 6 },
  scoreLabel: { fontSize: T.tiny + 1, fontWeight: "900", color: C.sub },
  scoreNum: { fontSize: 26, fontWeight: "900", color: C.ink, fontVariant: ["tabular-nums"] },
  combo: { fontSize: T.small, fontWeight: "900", color: C.accent },
  timeBox: { width: 52, height: 52, borderRadius: 26, backgroundColor: C.ink, alignItems: "center", justifyContent: "center", ...SHADOW_S },
  time: { fontSize: 22, fontWeight: "900", color: "#fff", fontVariant: ["tabular-nums"] },
  timeBar: { position: "absolute", left: 72, right: 80, height: 6, borderRadius: 3, backgroundColor: "rgba(255,255,255,0.7)", overflow: "hidden" },
  timeFill: { height: 6, backgroundColor: C.accent, borderRadius: 3 },
  pads: { position: "absolute", left: 12, right: 12, flexDirection: "row", justifyContent: "space-between" },
  pad: { width: 64, height: 48, borderRadius: 24, backgroundColor: "rgba(255,255,255,0.75)", alignItems: "center", justifyContent: "center", ...SHADOW_S },
  padText: { fontSize: 20, color: C.ink, fontWeight: "900" },
  overlay: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: C.scrim, alignItems: "center", justifyContent: "center", padding: 24 },
  panel: { backgroundColor: "#fff", borderRadius: 28, padding: 22, alignItems: "center", gap: 10, width: "100%", maxWidth: 380, ...SHADOW },
  kicker: { fontSize: 13, fontWeight: "900", color: C.accent, letterSpacing: 2 },
  panelH: { fontSize: T.h1, fontWeight: "900", color: C.ink },
  bigScore: { fontSize: 48, fontWeight: "900", color: C.ink },
  gotRow: { flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: C.goldSoft, borderRadius: 999, paddingHorizontal: 16, paddingVertical: 6 },
  gotText: { fontSize: T.h2, fontWeight: "900", color: C.ink },
  legend: { flexDirection: "row", justifyContent: "center", gap: 4 },
  legendItem: { alignItems: "center", width: 44 },
  legendText: { fontSize: T.tiny + 1, fontWeight: "900", color: C.mint },
  note: { fontSize: T.small, color: C.sub, textAlign: "center", lineHeight: 20 },
});
