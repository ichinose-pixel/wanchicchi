/**
 * 「ようす」の説明。4つそれぞれについて、いまの値・意味・減り方・少ないとどうなるか・上げ方を見せる。
 * 上げ方はそのまま押せる（押すとシートを閉じて、そのお世話をする）。
 */
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { ActionId } from "../lib/game";
import { LOW, STATS, type StatKey } from "../lib/needs";
import type { Stats } from "../lib/types";
import { C, HAIR, R } from "../lib/theme";
import { Sheet } from "./Sheets";

export function NeedsSheet({ name, stats, visible, focus, onClose, onCare }: { name: string; stats: Stats; visible: boolean; focus?: StatKey | null; onClose: () => void; onCare: (id: ActionId) => void }) {
  const list = focus ? [...STATS].sort((a, b) => (a.key === focus ? -1 : b.key === focus ? 1 : 0)) : STATS;
  return (
    <Sheet visible={visible} title="ようすの見かた" onClose={onClose}>
      <Text style={s.lead}>{name}の気持ちと体の調子です。時間とともに少しずつ変わります。0になっても、いなくなったりはしません。</Text>
      {list.map((i) => {
        const v = Math.round(Math.max(0, Math.min(100, stats[i.key])));
        const low = v < LOW;
        return (
          <View key={i.key} style={s.block} accessibilityLabel={`${i.label} ${v}`}>
            <View style={s.head}>
              <View style={[s.dot, { backgroundColor: i.color }]} />
              <Text style={s.label}>{i.label}</Text>
              <Text style={[s.value, low && { color: C.accentDark }]}>{low ? "少なめ　" : ""}{v}</Text>
            </View>
            <View style={s.track}>
              <View style={[s.fill, { width: `${Math.max(2, v)}%`, backgroundColor: i.color }]} />
            </View>
            <Text style={s.means}>{i.means}。</Text>
            <Text style={s.line}>
              <Text style={s.key}>減るとき　</Text>
              {i.drops}
            </Text>
            <Text style={s.line}>
              <Text style={s.key}>少ないと　</Text>
              {i.low}
            </Text>
            <View style={s.raise}>
              <Text style={s.key}>上げるには</Text>
              {i.raise.map((r) => (
                <Pressable
                  key={r.id}
                  onPress={() => {
                    onClose();
                    onCare(r.id);
                  }}
                  style={({ pressed }) => [s.act, pressed && { opacity: 0.6 }]}
                  accessibilityRole="button"
                  accessibilityLabel={`${r.label}をする`}
                >
                  <Text style={s.actText}>{r.label}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        );
      })}
    </Sheet>
  );
}

const s = StyleSheet.create({
  lead: { fontSize: 13, lineHeight: 20, color: C.sub, paddingVertical: 10 },
  block: { paddingVertical: 16, gap: 6, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: HAIR },
  head: { flexDirection: "row", alignItems: "center", gap: 8 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  label: { flex: 1, fontSize: 17, fontWeight: "900", color: C.ink },
  value: { fontSize: 15, fontWeight: "900", color: C.ink, fontVariant: ["tabular-nums"] },
  track: { height: 3, backgroundColor: "rgba(59,42,32,0.12)" },
  fill: { height: 3 },
  means: { fontSize: 14, lineHeight: 21, color: C.ink, fontWeight: "700", marginTop: 2 },
  line: { fontSize: 13, lineHeight: 20, color: C.ink },
  key: { fontSize: 12, fontWeight: "900", color: C.sub },
  raise: { flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap", marginTop: 4 },
  act: { minHeight: 36, paddingHorizontal: 14, borderRadius: R.m, borderWidth: 1, borderColor: C.ink, alignItems: "center", justifyContent: "center" },
  actText: { fontSize: 14, fontWeight: "800", color: C.ink },
});
