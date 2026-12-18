import { Redirect, router } from "expo-router";
import { ActivityIndicator, Image, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { TITLE_ART } from "../components/breedArt";
import { Button } from "../components/ui";
import { usePet } from "../lib/store";
import { C, T } from "../lib/theme";

/** タイトル。大きな犬の画像と、ひとこと、はじめるボタンだけ */
export default function Title() {
  const { ready, pet } = usePet();
  const inset = useSafeAreaInsets();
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
      <Image source={TITLE_ART} style={s.hero} resizeMode="cover" accessibilityIgnoresInvertColors accessible accessibilityLabel="部屋でくつろぐ柴犬の子犬" />
      <View style={[s.body, { paddingBottom: Math.max(inset.bottom, 16) + 8 }]}>
        <Text style={s.logo} accessibilityRole="header">
          わんちっち
        </Text>
        <Text style={s.lead}>ちいさな家族と、毎日いっしょに。</Text>
        <Text style={s.text}>ごはん、おさんぽ、おふろ。本当の時間といっしょに、子犬からおとなへ育っていきます。</Text>
        <View style={{ flex: 1, minHeight: 16 }} />
        <Button label="はじめる" onPress={() => router.push("/create")} />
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

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  hero: { width: "100%", height: "56%", backgroundColor: C.wall },
  body: { flex: 1, paddingHorizontal: 28, paddingTop: 24, gap: 6, maxWidth: 560, width: "100%", alignSelf: "center" },
  logo: { fontSize: 38, fontWeight: "900", color: C.ink, letterSpacing: 4 },
  lead: { fontSize: T.h3 + 1, fontWeight: "800", color: C.ink, marginTop: 2 },
  text: { fontSize: T.body - 1, lineHeight: 23, color: C.sub, marginTop: 4 },
  legal: { fontSize: 12, lineHeight: 18, color: C.sub, textAlign: "center", marginTop: 12 },
  link: { color: C.ink, textDecorationLine: "underline", fontWeight: "700" },
});
