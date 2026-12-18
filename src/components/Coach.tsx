/**
 * はじめて犬の画面を開いたときの案内（3ステップ）。
 * 画面のどこを見ればいいかを、その場所の近くに文字で示す。枠は最小限。
 */
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { C, R } from "../lib/theme";

const STEPS = [
  {
    at: "center" as const,
    h: "さわって、話しかけて",
    b: ["タップ　なでる", "長押し　しつけ・芸の練習", "床をタップ　そこへ呼ぶ"],
  },
  {
    at: "left" as const,
    h: "左上の「ようす」",
    b: ["おなか・ごきげん・きれい・げんき。", "少なくなると名前が赤くなります。", "押すと、意味と上げ方が見られます。"],
  },
  {
    at: "bottom" as const,
    h: "「お世話」から",
    b: ["ごはん・おふろ・ねんねなどは、ここから。", "いちばん足りないものは、すぐ上にお知らせが出ます。"],
  },
];

export function Coach({ name, onDone }: { name: string; onDone: () => void }) {
  const [i, setI] = useState(0);
  const inset = useSafeAreaInsets();
  const st = STEPS[i];
  const last = i === STEPS.length - 1;
  const place = st.at === "left" ? { top: inset.top + 262, left: 24, right: 24 } : st.at === "bottom" ? { bottom: 150, left: 24, right: 24 } : { top: "38%" as const, left: 24, right: 24 };
  return (
    <View style={StyleSheet.absoluteFill} accessibilityViewIsModal>
      <Pressable style={[StyleSheet.absoluteFill, s.scrim]} onPress={() => (last ? onDone() : setI(i + 1))} accessibilityLabel="つぎへ" />
      {st.at === "left" ? <View style={[s.ring, { top: inset.top + 104, left: 8, width: 150, height: 132 }]} pointerEvents="none" /> : null}
      {st.at === "bottom" ? <View style={[s.ring, { bottom: 6, alignSelf: "center", width: 176, height: 68 }]} pointerEvents="none" /> : null}
      <View style={[s.box, place]} pointerEvents="box-none">
        <Text style={s.step}>
          {i + 1} / {STEPS.length}　{i === 0 ? `${name}との暮らしかた` : ""}
        </Text>
        <Text style={s.h}>{st.h}</Text>
        {st.b.map((t) => (
          <Text key={t} style={s.b}>
            {t}
          </Text>
        ))}
        <View style={s.row}>
          <Pressable onPress={onDone} hitSlop={10} accessibilityRole="button" accessibilityLabel="案内をとじる">
            <Text style={s.skip}>スキップ</Text>
          </Pressable>
          <Pressable onPress={() => (last ? onDone() : setI(i + 1))} style={({ pressed }) => [s.next, pressed && { opacity: 0.7 }]} accessibilityRole="button">
            <Text style={s.nextText}>{last ? "はじめる" : "つぎへ"}</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  scrim: { backgroundColor: "rgba(36,24,16,0.62)" },
  ring: { position: "absolute", borderWidth: 2, borderColor: "#fff", borderRadius: R.m },
  box: { position: "absolute", gap: 4 },
  step: { fontSize: 12, fontWeight: "800", color: "rgba(255,255,255,0.7)", letterSpacing: 1 },
  h: { fontSize: 24, fontWeight: "900", color: "#fff", marginBottom: 6 },
  b: { fontSize: 15, lineHeight: 23, color: "#fff", fontWeight: "600" },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 16 },
  skip: { fontSize: 14, fontWeight: "700", color: "rgba(255,255,255,0.75)" },
  next: { minHeight: 46, paddingHorizontal: 26, borderRadius: R.m, backgroundColor: "#fff", alignItems: "center", justifyContent: "center" },
  nextText: { fontSize: 16, fontWeight: "900", color: C.ink },
});
