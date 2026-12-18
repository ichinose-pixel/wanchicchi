import { Redirect, router } from "expo-router";
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { usePet } from "../lib/store";
import { C, R, T } from "../lib/theme";

/**
 * タイトル。「どんな毎日が待っているか」を一目で伝える。
 * 画面いっぱいの子犬の写真 → ひとこと → いっしょの暮らしの3場面（おふろ・なでなで・おさんぽ）→ むかえるボタン。
 */
/** 写真の下につなげる色（あたたかい焦げ茶） */
const BG = "#24180F";
const HERO = require("../../assets/title/hero.jpg");
const MOMENTS = [
  { src: require("../../assets/title/bath.jpg"), label: "おふろ" },
  { src: require("../../assets/title/pet.jpg"), label: "なでなで" },
  { src: require("../../assets/title/walk.jpg"), label: "おさんぽ" },
];

export default function Title() {
  const { ready, pet } = usePet();
  const inset = useSafeAreaInsets();
  // 背の低い画面（iPhone SE など）では、説明文を省いて詰め、犬の顔に文字がかからないように
  const compact = useWindowDimensions().height < 740;
  if (!ready) {
    return (
      <View style={[s.root, { justifyContent: "center" }]}>
        <ActivityIndicator color={C.ink} />
      </View>
    );
  }
  if (pet) return <Redirect href="/home" />;

  return (
    <View style={s.root}>
      {/* web では Image に比率が効かないことがあるので、枠いっぱいに敷く */}
      {/* 写真は上の6割。犬の顔に文字がかからないようにし、下は暗い色へなじませる（枠は使わない） */}
      <View style={s.hero}>
        <Image source={HERO} style={s.fill} resizeMode="cover" accessible accessibilityLabel="舌を出して笑う柴犬の子犬" />
        <Svg width="100%" height="100%" style={StyleSheet.absoluteFill} pointerEvents="none">
          <Defs>
            <LinearGradient id="shade" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={BG} stopOpacity="0.45" />
              <Stop offset="0.18" stopColor={BG} stopOpacity="0" />
              <Stop offset="0.62" stopColor={BG} stopOpacity="0" />
              <Stop offset="1" stopColor={BG} stopOpacity="1" />
            </LinearGradient>
          </Defs>
          <Rect x="0" y="0" width="100%" height="100%" fill="url(#shade)" />
        </Svg>
      </View>

      <Text style={[s.logo, { top: inset.top + 18 }]} accessibilityRole="header">
        わんちっち
      </Text>

      <View style={[s.body, { paddingBottom: Math.max(inset.bottom, 16) + 6 }]}>
        <Text style={[s.lead, compact && s.leadCompact]}>{"ちいさな家族が、\nうちにやってくる。"}</Text>
        {compact ? null : <Text style={s.text}>ごはん、おふろ、おさんぽ。本当の時間といっしょに、子犬からおとなへ育っていきます。</Text>}

        <View style={[s.moments, compact && { marginTop: 12 }]} accessibilityLabel="おふろ、なでなで、おさんぽ。いっしょの毎日">
          {MOMENTS.map((m) => (
            <View key={m.label} style={s.moment}>
              <View style={s.shot}>
                <Image source={m.src} style={s.fill} resizeMode="cover" />
              </View>
              <Text style={s.momentLabel}>{m.label}</Text>
            </View>
          ))}
        </View>

        <Pressable testID="start" onPress={() => router.push("/create")} accessibilityRole="button" accessibilityLabel="子犬をむかえる" style={({ pressed }) => [s.cta, compact && { marginTop: 14 }, pressed && { transform: [{ scale: 0.97 }] }]}>
          <Text style={s.ctaText}>子犬をむかえる</Text>
        </Pressable>
        <Text style={s.breeds}>柴犬・トイプードル・ダックスフンドから選べます</Text>
        <Text style={s.legal}>
          はじめることで、
          <Text style={s.link} onPress={() => router.push("/legal/terms")} accessibilityRole="link">
            利用規約
          </Text>
          と
          <Text style={s.link} onPress={() => router.push("/legal/privacy")} accessibilityRole="link">
            プライバシーポリシー
          </Text>
          に同意したものとみなします。
        </Text>
      </View>
    </View>
  );
}

const shadow = { textShadowColor: "rgba(0,0,0,0.35)", textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 6 };

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: BG },
  hero: { position: "absolute", left: 0, right: 0, top: 0, height: "64%" },
  fill: { width: "100%", height: "100%" },
  logo: { position: "absolute", left: 24, fontSize: 22, fontWeight: "900", color: "#fff", letterSpacing: 3, ...shadow },
  body: { position: "absolute", left: 0, right: 0, bottom: 0, paddingHorizontal: 24, maxWidth: 560, width: "100%", alignSelf: "center" },
  lead: { fontSize: 30, lineHeight: 40, fontWeight: "900", color: "#fff", ...shadow },
  leadCompact: { fontSize: 25, lineHeight: 33 },
  text: { fontSize: T.body - 1, lineHeight: 22, color: "rgba(255,255,255,0.88)", marginTop: 8, ...shadow },
  moments: { flexDirection: "row", gap: 8, marginTop: 18 },
  moment: { flex: 1, gap: 5 },
  shot: { width: "100%", aspectRatio: 1, borderRadius: R.s, overflow: "hidden", backgroundColor: "#4A3628" },
  momentLabel: { fontSize: 12, fontWeight: "800", color: "rgba(255,255,255,0.92)", textAlign: "center" },
  cta: { marginTop: 20, height: 54, borderRadius: R.m, backgroundColor: "#fff", alignItems: "center", justifyContent: "center" },
  ctaText: { fontSize: T.body + 1, fontWeight: "900", color: C.ink, letterSpacing: 1 },
  breeds: { fontSize: 12, color: "rgba(255,255,255,0.8)", textAlign: "center", marginTop: 10 },
  legal: { fontSize: 11, lineHeight: 17, color: "rgba(255,255,255,0.62)", textAlign: "center", marginTop: 6 },
  link: { color: "#fff", textDecorationLine: "underline", fontWeight: "700" },
});
