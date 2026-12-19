import { useEffect } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text } from "react-native";
import { STEP_LABEL } from "../lib/generate";
import { sfx } from "../lib/sound";
import { usePet } from "../lib/store";
import { C, R, T } from "../lib/theme";

/** 写真から作っている3Dモデルの様子（作成中・できた・失敗）を、部屋の上に小さく出す */
export function CustomModelBanner({ top }: { top: number }) {
  const { pet, setPet } = usePet();
  const c = pet?.custom;
  const fresh = c?.status === "done" && !c.seen;
  useEffect(() => {
    if (fresh) sfx("fanfare");
  }, [fresh]);
  if (!pet || !c || (c.status === "done" && c.seen)) return null;
  if (c.status === "queued" || c.status === "working") {
    return (
      <Pressable style={[s.pill, { top }]} accessibilityRole="text" accessibilityLabel={`3Dモデルを作っています。${STEP_LABEL[c.step ?? "queued"] ?? ""}`} testID="custom-working">
        <ActivityIndicator size="small" color="#fff" />
        <Text style={s.text}>3Dモデル：{STEP_LABEL[c.step ?? "queued"] ?? "作っています"}</Text>
      </Pressable>
    );
  }
  if (c.status === "failed") {
    return (
      <Pressable style={[s.pill, s.fail, { top }]} onPress={() => setPet((p) => ({ ...p, custom: null }))} accessibilityRole="button" accessibilityLabel={`3Dモデルを作れませんでした。${c.error ?? ""}。タップでとじる`} testID="custom-failed">
        <Text style={s.text}>3Dモデルを作れませんでした{c.error ? `（${c.error}）` : ""}　とじる</Text>
      </Pressable>
    );
  }
  return (
    <Pressable style={[s.pill, s.done, { top }]} onPress={() => setPet((p) => (p.custom ? { ...p, custom: { ...p.custom, seen: true } } : p))} accessibilityRole="button" accessibilityLabel={`${pet.name}の3Dモデルができました。タップでとじる`} testID="custom-done">
      <Text style={s.text}>{pet.name}の3Dモデルができました！　OK</Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  pill: { position: "absolute", alignSelf: "center", maxWidth: "92%", flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: C.ink, borderRadius: R.s, paddingHorizontal: 12, paddingVertical: 8, minHeight: 36, zIndex: 3 },
  fail: { backgroundColor: C.accentDark },
  done: { backgroundColor: C.mint },
  text: { color: "#fff", fontSize: T.small, fontWeight: "800", flexShrink: 1 },
});
