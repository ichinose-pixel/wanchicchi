import { Redirect, router } from "expo-router";
import { useState } from "react";
import { Image, Pressable, ScrollView, StyleSheet, Switch, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Puppy } from "../components/Puppy";
import { Button } from "../components/ui";
import { moodOf, setGrowthPaused, skipTime, STAGES } from "../lib/game";
import { usePet } from "../lib/store";
import { C } from "../lib/theme";

const fmt = (t: number) => {
  const d = new Date(t);
  return `${d.getMonth() + 1}/${d.getDate()} ${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")}`;
};

export default function Album() {
  const { ready, pet, setPet } = usePet();
  const [confirmReset, setConfirmReset] = useState(false);
  if (!ready) return null;
  if (!pet) return <Redirect href="/" />;

  const c = pet.counts;
  const figures: [string, number][] = [
    ["おさんぽ", c.walk],
    ["ごはん", c.feed],
    ["なでた", c.pet],
    ["あそんだ", c.play],
  ];

  return (
    <SafeAreaView style={s.root}>
      <ScrollView contentContainerStyle={s.scroll}>
        <Pressable onPress={() => router.back()} accessibilityRole="button" style={s.back}>
          <Text style={s.backText}>‹ {pet.name}のところへ</Text>
        </Pressable>
        <Text style={s.h1}>{pet.name}のアルバム</Text>

        <View style={s.compare}>
          {pet.photo ? (
            <View style={s.side}>
              <Image source={{ uri: pet.photo }} style={s.photo} />
              <Text style={s.caption}>思い出の写真</Text>
            </View>
          ) : null}
          <View style={[s.side, s.stage]}>
            <Puppy traits={pet.traits} stage={pet.stage} mood={moodOf(pet)} size={pet.photo ? 150 : 200} uid="album" />
            <Text style={s.caption}>いまの{pet.name}（{STAGES[pet.stage].label}）</Text>
          </View>
        </View>

        <View style={s.figures}>
          {figures.map(([l, n]) => (
            <View key={l} style={s.fig}>
              <Text style={s.figN}>{n}</Text>
              <Text style={s.figL}>{l}</Text>
            </View>
          ))}
        </View>

        <Text style={s.h2}>にっき</Text>
        <View style={s.card}>
          {pet.diary.map((e, i) => (
            <View key={`${e.at}-${i}`} style={[s.entry, i > 0 && s.entryLine]}>
              <Text style={s.entryAt}>{fmt(e.at)}</Text>
              <Text style={s.entryText}>{e.text}</Text>
            </View>
          ))}
        </View>

        <Text style={s.h2}>せってい</Text>
        <View style={s.card}>
          <View style={s.row}>
            <View style={{ flex: 1 }}>
              <Text style={s.rowH}>成長をとめる</Text>
              <Text style={s.rowB}>オンにすると、いまの姿のまま暮らせます</Text>
            </View>
            <Switch value={pet.growthPaused} onValueChange={(v) => setPet((p) => setGrowthPaused(p, v))} trackColor={{ true: C.accent }} accessibilityLabel="成長をとめる" />
          </View>
        </View>

        <Text style={s.h2}>試作用</Text>
        <View style={[s.card, { gap: 10 }]}>
          <Text style={s.rowB}>製品版では外す、動作確認用の時間スキップです。</Text>
          <View style={{ flexDirection: "row", gap: 10 }}>
            <Button kind="ghost" label="+6時間" style={{ flex: 1 }} onPress={() => setPet((p) => skipTime(p, 6))} />
            <Button kind="ghost" label="+3日" style={{ flex: 1 }} onPress={() => setPet((p) => skipTime(p, 72))} />
          </View>
          {confirmReset ? (
            <View style={{ gap: 8 }}>
              <Text style={s.rowH}>{pet.name}とのデータを消して、最初からやり直しますか？</Text>
              <View style={{ flexDirection: "row", gap: 10 }}>
                <Button kind="ghost" label="やめる" style={{ flex: 1 }} onPress={() => setConfirmReset(false)} />
                <Button
                  label="消す"
                  style={{ flex: 1, backgroundColor: C.accentDark }}
                  onPress={() => {
                    setPet(null);
                    router.replace("/");
                  }}
                />
              </View>
            </View>
          ) : (
            <Button kind="ghost" label="最初からやり直す" onPress={() => setConfirmReset(true)} />
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  scroll: { padding: 20, paddingBottom: 48, gap: 14, maxWidth: 560, width: "100%", alignSelf: "center" },
  back: { minHeight: 44, justifyContent: "center", alignSelf: "flex-start" },
  backText: { fontSize: 16, color: C.sub, fontWeight: "700" },
  h1: { fontSize: 30, fontWeight: "900", color: C.ink },
  h2: { fontSize: 18, fontWeight: "900", color: C.ink, marginTop: 8 },
  compare: { flexDirection: "row", gap: 12 },
  side: { flex: 1, alignItems: "center", gap: 6 },
  stage: { backgroundColor: C.wall, borderRadius: 20, paddingVertical: 8, justifyContent: "flex-end" },
  photo: { width: "100%", aspectRatio: 1, borderRadius: 20 },
  caption: { fontSize: 13, fontWeight: "700", color: C.sub, textAlign: "center" },
  figures: { flexDirection: "row", gap: 8 },
  fig: { flex: 1, backgroundColor: "#fff", borderRadius: 16, paddingVertical: 12, alignItems: "center" },
  figN: { fontSize: 28, fontWeight: "900", color: C.accent },
  figL: { fontSize: 13, fontWeight: "700", color: C.sub },
  card: { backgroundColor: "#fff", borderRadius: 20, padding: 16 },
  entry: { paddingVertical: 10, gap: 2 },
  entryLine: { borderTopWidth: 1, borderTopColor: C.line },
  entryAt: { fontSize: 13, color: C.sub, fontWeight: "700" },
  entryText: { fontSize: 16, color: C.ink, lineHeight: 24 },
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
  rowH: { fontSize: 16, fontWeight: "800", color: C.ink },
  rowB: { fontSize: 14, color: C.sub, marginTop: 2 },
});
