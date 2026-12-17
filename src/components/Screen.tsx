import { router } from "expo-router";
import type { ReactNode } from "react";
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { C, SHADOW_S } from "../lib/theme";
import { BackButton } from "./ui";

/** もどるボタンと見出しのある、縦に流れる画面 */
export function Screen({ title, back = "もどる", children }: { title: string; back?: string; children: ReactNode }) {
  return (
    <SafeAreaView style={s.root}>
      <ScrollView contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled">
        <BackButton label={back} onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))} />
        <Text style={s.h1} accessibilityRole="header">
          {title}
        </Text>
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

export const SectionTitle = ({ children }: { children: string }) => (
  <Text style={s.h2} accessibilityRole="header">
    {children}
  </Text>
);

export const Card = ({ children }: { children: ReactNode }) => <View style={s.card}>{children}</View>;

/** 設定の1行。onPress なら押せる行、value なら切り替え */
export function Row({
  title,
  body,
  value,
  onValueChange,
  onPress,
  right,
  first,
}: {
  title: string;
  body?: string;
  value?: boolean;
  onValueChange?: (v: boolean) => void;
  onPress?: () => void;
  right?: string;
  first?: boolean;
}) {
  const inner = (
    <>
      <View style={{ flex: 1 }}>
        <Text style={s.rowH}>{title}</Text>
        {body ? <Text style={s.rowB}>{body}</Text> : null}
      </View>
      {onValueChange ? <Switch value={!!value} onValueChange={onValueChange} trackColor={{ true: C.accent }} accessibilityLabel={title} /> : null}
      {right ? <Text style={s.right}>{right}</Text> : null}
      {onPress ? <Text style={s.chev}>›</Text> : null}
    </>
  );
  return onPress ? (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [s.row, !first && s.rowLine, pressed && { opacity: 0.6 }]}>
      {inner}
    </Pressable>
  ) : (
    <View style={[s.row, !first && s.rowLine]}>{inner}</View>
  );
}

export const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  scroll: { padding: 20, paddingBottom: 48, gap: 12, maxWidth: 560, width: "100%", alignSelf: "center" },
  back: { minHeight: 44, flexDirection: "row", alignItems: "center", gap: 8, alignSelf: "flex-start" },
  backDot: { width: 40, height: 40, borderRadius: 20, backgroundColor: "#fff", alignItems: "center", justifyContent: "center", ...SHADOW_S },
  backArrow: { fontSize: 26, lineHeight: 28, color: C.ink, fontWeight: "700", marginTop: -3, marginLeft: -2 },
  backText: { fontSize: 15, color: C.sub, fontWeight: "800" },
  h1: { fontSize: 28, lineHeight: 34, fontWeight: "900", color: C.ink },
  h2: { fontSize: 18, fontWeight: "900", color: C.ink, marginTop: 10 },
  card: { backgroundColor: "#fff", borderRadius: 20, paddingHorizontal: 16, paddingVertical: 4, ...SHADOW_S },
  row: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 56, paddingVertical: 10 },
  rowLine: { borderTopWidth: 1, borderTopColor: C.line },
  rowH: { fontSize: 16, fontWeight: "800", color: C.ink },
  rowB: { fontSize: 13, lineHeight: 19, color: C.sub, marginTop: 2 },
  right: { fontSize: 15, color: C.sub, fontWeight: "700" },
  chev: { fontSize: 22, color: "#CDB8A4", fontWeight: "700" },
  p: { fontSize: 15, lineHeight: 24, color: C.ink },
});
