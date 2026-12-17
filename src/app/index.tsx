import { Redirect, router } from "expo-router";
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Puppy } from "../components/Puppy";
import { Button } from "../components/ui";
import { PRESETS } from "../lib/defaults";
import { usePet } from "../lib/store";
import { C } from "../lib/theme";

export default function Welcome() {
  const { ready, pet } = usePet();
  if (!ready) {
    return (
      <View style={[s.root, { justifyContent: "center" }]}>
        <ActivityIndicator color={C.accent} />
      </View>
    );
  }
  if (pet) return <Redirect href="/home" />;

  return (
    <SafeAreaView style={s.root}>
      <ScrollView contentContainerStyle={s.scroll}>
        <Text style={s.logo}>わんちっち</Text>
        <View style={s.hero}>
          <View style={s.sun} />
          <View style={s.pups}>
            <View style={{ marginRight: -40, marginTop: 30 }}>
              <Puppy traits={PRESETS[2].traits} stage={0} mood="normal" size={130} uid="w1" />
            </View>
            <Puppy traits={PRESETS[0].traits} stage={1} mood="happy" size={190} uid="w2" />
            <View style={{ marginLeft: -40, marginTop: 30 }}>
              <Puppy traits={PRESETS[1].traits} stage={0} mood="normal" size={130} uid="w3" />
            </View>
          </View>
          <View style={s.floor} />
        </View>
        <Text style={s.title}>あの子に、{"\n"}もう一度会える。</Text>
        <Text style={s.body}>
          写真を1枚えらぶだけ。毛色も、耳のかたちも、チャームポイントも。あなたの犬の子犬時代を再現して、いっしょに暮らしはじめます。
        </Text>
        <View style={s.points}>
          {[
            ["思い出の写真から", "古いプリント写真をスマホで撮ってもOK"],
            ["毎日のおせわ", "ごはん・おさんぽ・おふろ。時間とともに成長します"],
            ["ずっと子犬のままでも", "成長を止めて、子犬の時間を楽しめます"],
          ].map(([h, b]) => (
            <View key={h} style={s.point}>
              <Text style={s.pointH}>{h}</Text>
              <Text style={s.pointB}>{b}</Text>
            </View>
          ))}
        </View>
        <Button label="うちの子をむかえる" onPress={() => router.push("/create")} />
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  scroll: { padding: 20, paddingBottom: 40, gap: 18, maxWidth: 560, width: "100%", alignSelf: "center" },
  logo: { fontSize: 22, fontWeight: "900", color: C.accent, letterSpacing: 1 },
  hero: { height: 270, borderRadius: 28, backgroundColor: C.sky, overflow: "hidden", justifyContent: "flex-end" },
  sun: { position: "absolute", width: 90, height: 90, borderRadius: 45, backgroundColor: "#FFE38A", top: 22, right: 28 },
  pups: { flexDirection: "row", justifyContent: "center", alignItems: "flex-end", zIndex: 1, marginBottom: 14 },
  floor: { position: "absolute", left: 0, right: 0, bottom: 0, height: 70, backgroundColor: "#9ED68A" },
  title: { fontSize: 36, lineHeight: 42, fontWeight: "900", color: C.ink },
  body: { fontSize: 16, lineHeight: 26, color: C.ink },
  points: { gap: 10 },
  point: { backgroundColor: "#fff", borderRadius: 18, padding: 14 },
  pointH: { fontSize: 16, fontWeight: "800", color: C.ink },
  pointB: { fontSize: 14, color: C.sub, marginTop: 2 },
});
