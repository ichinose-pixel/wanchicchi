import { Pressable, StyleSheet, Text, View, type PressableProps, type StyleProp, type ViewStyle } from "react-native";
import { C, R } from "../lib/theme";

type BtnProps = PressableProps & { label: string; kind?: "primary" | "ghost"; style?: StyleProp<ViewStyle> };

export function Button({ label, kind = "primary", style, disabled, ...rest }: BtnProps) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      style={({ pressed }) => [s.btn, kind === "ghost" && s.ghost, pressed && { transform: [{ scale: 0.97 }] }, disabled && { opacity: 0.45 }, style]}
      {...rest}
    >
      <Text style={[s.btnText, kind === "ghost" && { color: C.ink }]}>{label}</Text>
    </Pressable>
  );
}

export function StatBar({ label, value, color }: { label: string; value: number; color: string }) {
  const low = value < 25;
  return (
    <View style={s.stat} accessibilityLabel={`${label} ${Math.round(value)}`}>
      <Text style={s.statLabel}>{label}</Text>
      <View style={s.track}>
        <View style={[s.fill, { width: `${Math.max(4, value)}%`, backgroundColor: color }]} />
      </View>
      {low && <Text style={[s.statLabel, { color: C.accentDark, width: 14 }]}>!</Text>}
    </View>
  );
}

export function Chip({ label, active, onPress, swatch }: { label?: string; active?: boolean; onPress: () => void; swatch?: string }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: !!active }}
      onPress={onPress}
      style={[s.chip, active && s.chipOn, swatch ? { paddingHorizontal: 6 } : null]}
    >
      {swatch && <View style={[s.swatch, { backgroundColor: swatch }]} />}
      {label ? <Text style={[s.chipText, active && { color: "#fff" }]}>{label}</Text> : null}
    </Pressable>
  );
}

const s = StyleSheet.create({
  btn: { backgroundColor: C.accent, borderRadius: 999, minHeight: 54, paddingHorizontal: 24, alignItems: "center", justifyContent: "center" },
  ghost: { backgroundColor: "#fff", borderWidth: 2, borderColor: C.line },
  btnText: { color: "#fff", fontSize: 17, fontWeight: "800" },
  stat: { flexDirection: "row", alignItems: "center", gap: 8, flex: 1, minWidth: 140 },
  statLabel: { fontSize: 13, fontWeight: "700", color: C.ink, width: 62 },
  track: { flex: 1, height: 12, borderRadius: 6, backgroundColor: "#F4E6D6", overflow: "hidden" },
  fill: { height: "100%", borderRadius: 6 },
  chip: { minHeight: 44, minWidth: 44, borderRadius: 999, borderWidth: 2, borderColor: C.line, backgroundColor: "#fff", paddingHorizontal: 14, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6 },
  chipOn: { backgroundColor: C.ink, borderColor: C.ink },
  chipText: { fontSize: 15, fontWeight: "700", color: C.ink },
  swatch: { width: 28, height: 28, borderRadius: 14, borderWidth: 1, borderColor: "rgba(0,0,0,0.15)" },
});

export { R };
