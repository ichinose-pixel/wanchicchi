/**
 * ホーム画面から開く下からのシート：しつけ（芸の練習）と、きせかえ。
 */
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { canWear, OUTFITS, type OutfitKind } from "../lib/outfits";
import { mastered, successRate, TRICKS, type TrickId } from "../lib/tricks";
import type { Pet } from "../lib/types";
import { C, HAIR, R } from "../lib/theme";

export function Sheet({ visible, title, onClose, children }: { visible: boolean; title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={s.back} onPress={onClose} accessibilityLabel="とじる" />
      <View style={s.sheet} accessibilityViewIsModal>
        <View style={s.grab} />
        <View style={s.head}>
          <Text style={s.title}>{title}</Text>
          <Pressable onPress={onClose} hitSlop={10} accessibilityRole="button" accessibilityLabel="とじる">
            <Text style={s.close}>とじる</Text>
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={{ gap: 0, paddingBottom: 28 }}>{children}</ScrollView>
      </View>
    </Modal>
  );
}

export function TrickSheet({ pet, days, visible, onClose, onTry }: { pet: Pet; days: number; visible: boolean; onClose: () => void; onTry: (id: TrickId) => void }) {
  return (
    <Sheet visible={visible} title="しつけ・芸" onClose={onClose}>
      <Text style={s.note}>声をかけるほど上手になります。最初は3回に1回くらい。</Text>
      {TRICKS.map((t) => {
        const n = pet.tricks[t.id] ?? 0;
        const open = days >= t.minDays;
        const pct = Math.round(successRate(n) * 100);
        return (
          <Pressable
            key={t.id}
            disabled={!open}
            onPress={() => onTry(t.id)}
            style={({ pressed }) => [s.row, !open && { opacity: 0.5 }, pressed && { transform: [{ scale: 0.98 }] }]}
            accessibilityRole="button"
            accessibilityLabel={open ? `${t.label}（成功率${pct}%）` : `${t.label}（${t.minDays}日目から）`}
          >
            <View style={{ flex: 1 }}>
              <Text style={s.rowH}>
                {t.label}
                {mastered(n) ? <Text style={s.badge}>  おぼえた！</Text> : null}
              </Text>
              {open ? (
                <View style={s.bar}>
                  <View style={[s.barIn, { width: `${pct}%` }]} />
                </View>
              ) : (
                <Text style={s.rowB}>うちに来て{t.minDays}日目から練習できます</Text>
              )}
            </View>
            <Text style={[s.pct, !open && { color: C.sub, fontSize: 13 }]}>{open ? `${pct}%` : "まだ"}</Text>
          </Pressable>
        );
      })}
    </Sheet>
  );
}

const KIND_LABEL: Record<OutfitKind, string> = { collar: "首輪", bandana: "バンダナ" };

export function OutfitSheet({ pet, visible, onClose, onPick }: { pet: Pet; visible: boolean; onClose: () => void; onPick: (kind: OutfitKind, id: string | null) => void }) {
  return (
    <Sheet visible={visible} title="きせかえ" onClose={onClose}>
      <Text style={s.note}>なかよし度が上がると増えます。ショップやガチャでも手に入ります。</Text>
      {(["collar", "bandana"] as OutfitKind[]).map((kind) => (
        <View key={kind}>
          <Text style={s.kind}>{KIND_LABEL[kind]}</Text>
          <View style={s.grid}>
            <Pressable onPress={() => onPick(kind, null)} style={[s.item, pet.outfit[kind] === null && s.on]} accessibilityRole="button" accessibilityLabel={`${KIND_LABEL[kind]}なし`}>
              <View style={[s.swatch, { backgroundColor: "#F1E7DB" }]} />
              <Text style={s.itemText}>なし</Text>
            </Pressable>
            {OUTFITS.filter((o) => o.kind === kind && (!o.shop || pet.owned.includes(o.id))).map((o) => {
              const open = canWear(o, pet.bond, pet.owned);
              const on = pet.outfit[kind] === o.id;
              return (
                <Pressable
                  key={o.id}
                  disabled={!open}
                  onPress={() => onPick(kind, o.id)}
                  style={[s.item, on && s.on, !open && { opacity: 0.45 }]}
                  accessibilityRole="button"
                  accessibilityLabel={open ? o.label : `${o.label}（なかよし度${o.bond}で）`}
                >
                  <View style={[s.swatch, { backgroundColor: open ? o.color : "#DDD" }]}>{open && o.accent ? <View style={[s.dot, { backgroundColor: o.accent }]} /> : null}</View>
                  <Text style={s.itemText} numberOfLines={2}>
                    {open ? o.label : `なかよし度${o.bond}`}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      ))}
    </Sheet>
  );
}

const s = StyleSheet.create({
  back: { flex: 1, backgroundColor: "rgba(59,42,32,0.28)" },
  sheet: { position: "absolute", left: 0, right: 0, bottom: 0, maxHeight: "76%", backgroundColor: C.bg, borderTopLeftRadius: R.xl, borderTopRightRadius: R.xl, paddingHorizontal: 20, paddingTop: 8 },
  grab: { alignSelf: "center", width: 36, height: 4, borderRadius: 2, backgroundColor: "#D9C7B4", marginBottom: 10 },
  head: { flexDirection: "row", alignItems: "center", marginBottom: 4, paddingBottom: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: HAIR },
  title: { flex: 1, fontSize: 19, fontWeight: "900", color: C.ink },
  close: { fontSize: 15, fontWeight: "800", color: C.sub },
  note: { fontSize: 13, lineHeight: 19, color: C.sub, paddingVertical: 10 },
  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 14, minHeight: 64, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: HAIR },
  rowH: { fontSize: 17, fontWeight: "900", color: C.ink },
  rowB: { fontSize: 13, color: C.sub, marginTop: 4 },
  badge: { fontSize: 12, color: C.accentDark, fontWeight: "900" },
  bar: { height: 3, backgroundColor: "rgba(59,42,32,0.12)", marginTop: 10 },
  barIn: { height: 3, backgroundColor: C.happy },
  pct: { fontSize: 16, fontWeight: "900", color: C.ink, minWidth: 46, textAlign: "right", fontVariant: ["tabular-nums"] },
  kind: { fontSize: 13, fontWeight: "900", color: C.sub, letterSpacing: 1, marginTop: 12, marginBottom: 8 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  item: { width: "31%", borderRadius: R.m, paddingVertical: 10, paddingHorizontal: 6, alignItems: "center", gap: 6, borderWidth: 1, borderColor: HAIR },
  on: { borderColor: C.ink, borderWidth: 2 },
  swatch: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  dot: { width: 10, height: 10, borderRadius: 5 },
  itemText: { fontSize: 12, fontWeight: "700", color: C.ink, textAlign: "center" },
});
