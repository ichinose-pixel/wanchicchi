import { Redirect } from "expo-router";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { Puppy } from "../components/Puppy";
import { PRESETS } from "../lib/defaults";
import { STAGES } from "../lib/game";
import { C } from "../lib/theme";
import type { Mood, Stage } from "../lib/types";

/** 開発用：全パターンの描画確認（/gallery） */
export default function Gallery() {
  if (!__DEV__) return <Redirect href="/" />;
  const moods: Mood[] = ["happy", "normal", "sad", "sleepy"];
  return (
    <ScrollView contentContainerStyle={s.wrap}>
      {PRESETS.map((p, pi) => (
        <View key={p.label} style={s.row}>
          <Text style={s.h}>{p.label}</Text>
          <View style={s.grid}>
            {([0, 1, 2, 3] as Stage[]).map((st) => (
              <View key={st} style={s.cell}>
                <Puppy traits={p.traits} stage={st} mood={moods[st]} size={110} uid={`g${pi}${st}`} />
                <Text style={s.c}>{STAGES[st].label}・{moods[st]}</Text>
              </View>
            ))}
          </View>
        </View>
      ))}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  wrap: { padding: 12, gap: 12, backgroundColor: C.bg },
  row: { gap: 4 },
  h: { fontSize: 16, fontWeight: "900", color: C.ink },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  cell: { backgroundColor: C.wall, borderRadius: 14, alignItems: "center", padding: 4 },
  c: { fontSize: 11, color: C.sub },
});
