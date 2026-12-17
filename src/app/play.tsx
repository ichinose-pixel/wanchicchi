/**
 * あそぶ：ミニゲームとフォトコンテスト。どちらも「ほね」がたまって、ショップで使える。
 */
import { Redirect, router } from "expo-router";
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Svg, { Circle, Defs, Ellipse, LinearGradient, Path, Rect, Stop } from "react-native-svg";
import { Points, TabBar } from "../components/Hud";
import { UiIcon } from "../components/Icons";
import { ranking, result, themeFor, weekOf, weekStart } from "../lib/contest";
import { dayKey, nowFor } from "../lib/game";
import { GAME_BONES_DAY } from "../lib/minigame";
import { usePet } from "../lib/store";
import { C, R, SHADOW_S, T } from "../lib/theme";

export default function Play() {
  const { ready, pet } = usePet();
  if (!ready) return null;
  if (!pet) return <Redirect href="/" />;
  const now = nowFor(pet);
  const week = weekOf(now);
  const theme = themeFor(week);
  const left = Math.max(0, Math.ceil((weekStart(week + 1) - now) / 86400000));
  const entered = pet.contest?.week === week;
  const rank = entered ? ranking(pet, week, now).findIndex((e) => e.mine) + 1 : 0;
  const done = result(pet);
  const earnedToday = pet.games.day === dayKey(now) ? pet.games.earned : 0;

  return (
    <SafeAreaView style={s.root} edges={["top", "left", "right"]}>
      <ScrollView contentContainerStyle={s.scroll}>
        <View style={s.head}>
          <Text style={s.h1}>あそぶ</Text>
          <Points value={pet.wallet.bones} onPress={() => router.replace("/shop")} />
        </View>
        <Text style={s.lead}>ミニゲームやフォトコンテストで「ほね」をためて、ショップでおやつやおもちゃと交換しよう。</Text>

        <Pressable onPress={() => router.push("/catch")} style={({ pressed }) => [s.card, pressed && s.pressed]} accessibilityRole="button" accessibilityLabel="おやつキャッチであそぶ">
          <View style={[s.art, { backgroundColor: "#FFE9C7" }]}>
            <CatchArt />
          </View>
          <View style={s.body}>
            <View style={s.titleRow}>
              <Text style={s.title}>おやつキャッチ</Text>
              <View style={s.go}>
                <Text style={s.goText}>あそぶ</Text>
              </View>
            </View>
            <Text style={s.text}>落ちてくるおやつを受けとめよう。チョコ・たまねぎ・ぶどうは犬にはダメ！</Text>
            <Text style={s.meta}>
              ベスト {pet.games.catchBest}点・今日のほね {earnedToday}/{GAME_BONES_DAY}
            </Text>
          </View>
        </Pressable>

        <Pressable onPress={() => router.push("/contest")} style={({ pressed }) => [s.card, pressed && s.pressed]} accessibilityRole="button" accessibilityLabel="フォトコンテストを見る">
          <View style={[s.art, { backgroundColor: "#E4F1FF" }]}>
            <ContestArt />
            {entered && pet.contest ? <Image source={{ uri: pet.contest.uri }} style={s.myPhoto} /> : null}
          </View>
          <View style={s.body}>
            <View style={s.titleRow}>
              <Text style={s.kicker}>今週のお題</Text>
              {done ? (
                <View style={[s.go, { backgroundColor: C.gold }]}>
                  <Text style={s.goText}>結果発表</Text>
                </View>
              ) : (
                <View style={s.go}>
                  <Text style={s.goText}>{entered ? "見る" : "参加する"}</Text>
                </View>
              )}
            </View>
            <Text style={s.title}>{theme.label}</Text>
            <Text style={s.text}>{theme.text}。カメラで撮った写真で参加できます。</Text>
            <Text style={s.meta}>{entered ? `いま ${rank}位・のこり${left}日` : `しめきりまで あと${left}日・参加で ほね20`}</Text>
          </View>
        </Pressable>
      </ScrollView>
      <TabBar current="play" />
    </SafeAreaView>
  );
}

function CatchArt() {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 320 120" preserveAspectRatio="xMidYMid slice">
      <Defs>
        <LinearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#FFF4DC" />
          <Stop offset="1" stopColor="#FFD9A0" />
        </LinearGradient>
      </Defs>
      <Rect width={320} height={120} fill="url(#sky)" />
      <Rect y={100} width={320} height={20} fill="#E9B98A" />
      {[
        [70, 30, 0.4],
        [150, 18, -0.3],
        [240, 42, 0.8],
      ].map(([x, y, r]) => (
        <Path
          key={x}
          d="M-11 -2 a4.5 4.5 0 1 1 4 -5.5 h14 a4.5 4.5 0 1 1 4 5.5 a4.5 4.5 0 1 1 -4 5.5 h-14 a4.5 4.5 0 1 1 -4 -5.5 z"
          fill="#FFF6E6"
          stroke="#C98A55"
          strokeWidth={2.4}
          transform={`translate(${x} ${y}) rotate(${r * 57})`}
        />
      ))}
      {/* 口を開けて、ほねを待つ犬 */}
      <Path d="M138 104 q-4 -34 22 -44 q24 -8 44 6 q16 12 12 38 z" fill="#D9934E" stroke="#5A3E2E" strokeWidth={2.6} strokeLinejoin="round" />
      <Path d="M146 70 q-14 -2 -16 16 q8 2 16 -6 z M206 70 q14 -2 16 16 q-8 2 -16 -6 z" fill="#B8733A" stroke="#5A3E2E" strokeWidth={2.4} strokeLinejoin="round" />
      <Path d="M160 104 q2 -22 16 -24 q14 2 16 24 z" fill="#FFF4E4" />
      <Circle cx={164} cy={80} r={3.2} fill="#3B2A20" />
      <Circle cx={190} cy={80} r={3.2} fill="#3B2A20" />
      <Circle cx={165} cy={79} r={1} fill="#fff" />
      <Circle cx={191} cy={79} r={1} fill="#fff" />
      <Ellipse cx={177} cy={88} rx={4.5} ry={3.2} fill="#3B2A20" />
      <Path d="M170 94 q7 10 14 0 z" fill="#FF8FA3" stroke="#5A3E2E" strokeWidth={2} strokeLinejoin="round" />
    </Svg>
  );
}

function ContestArt() {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 320 120" preserveAspectRatio="xMidYMid slice">
      <Rect width={320} height={120} fill="#E4F1FF" />
      {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
        <Path key={i} d={`M${20 + i * 40} 0 l14 0 l-6 120 l-14 0 z`} fill="#D3E7FB" />
      ))}
      <Rect x={40} y={22} width={70} height={84} rx={6} fill="#fff" stroke="#5A3E2E" strokeWidth={2.4} transform="rotate(-8 75 64)" />
      <Rect x={48} y={30} width={54} height={56} rx={3} fill="#FFD9A0" transform="rotate(-8 75 64)" />
      <Path d="M250 26 h34 v14 a17 17 0 0 1 -34 0 z" fill="#FFB627" stroke="#5A3E2E" strokeWidth={2.4} />
      <Path d="M250 32 h-8 a8 8 0 0 0 8 10 M284 32 h8 a8 8 0 0 1 -8 10" fill="none" stroke="#5A3E2E" strokeWidth={2.4} />
      <Rect x={262} y={56} width={10} height={14} fill="#FFB627" stroke="#5A3E2E" strokeWidth={2.4} />
      <Rect x={252} y={70} width={30} height={10} rx={3} fill="#C98A55" stroke="#5A3E2E" strokeWidth={2.4} />
    </Svg>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  scroll: { padding: 20, paddingBottom: 32, gap: 14, maxWidth: 560, width: "100%", alignSelf: "center" },
  head: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 4 },
  h1: { fontSize: 28, fontWeight: "900", color: C.ink },
  lead: { fontSize: T.body, lineHeight: 23, color: C.ink },
  card: { backgroundColor: "#fff", borderRadius: R.l, overflow: "hidden", ...SHADOW_S },
  pressed: { transform: [{ scale: 0.98 }] },
  art: { height: 120 },
  myPhoto: { position: "absolute", left: 44, top: 14, width: 66, height: 88, borderRadius: 6, borderWidth: 3, borderColor: "#fff", transform: [{ rotate: "-8deg" }] },
  body: { padding: 14, gap: 4 },
  titleRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  kicker: { fontSize: T.tiny + 1, fontWeight: "900", color: C.accent, letterSpacing: 1 },
  title: { fontSize: T.h3 + 1, fontWeight: "900", color: C.ink },
  go: { backgroundColor: C.accent, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 6 },
  goText: { color: "#fff", fontSize: T.small, fontWeight: "900" },
  text: { fontSize: T.small + 1, color: C.sub, lineHeight: 20 },
  meta: { fontSize: T.tiny + 1, color: C.sub, fontWeight: "800", marginTop: 2 },
});
