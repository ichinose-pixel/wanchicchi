/**
 * ゲーム画面の部品：ようす（4つのステータス）、お世話の道具、ほね、下のタブ。
 * 3D の上には枠をなるべく置かない。文字そのものに薄いかげをつけて読ませる。
 */
import { router } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { ActionId } from "../lib/game";
import { LOW, STATS } from "../lib/needs";
import type { Stats } from "../lib/types";
import { C, HAIR, T } from "../lib/theme";
import { ActionIcon, UiIcon, type UiIconId } from "./Icons";

/** 3D の上の文字を読みやすくする、うすい光のかげ */
export const glow = { textShadowColor: C.glow, textShadowRadius: 8, textShadowOffset: { width: 0, height: 0 } } as const;

/**
 * ようす：名前つきの細いメーターを4本。押すと説明が開く。
 * 少ないものは名前がさし色になり、「!」がつく。
 */
export function StatMeters({ stats, onPress }: { stats: Stats; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [s.meters, pressed && { opacity: 0.6 }]} accessibilityRole="button" accessibilityLabel={`ようす：${STATS.map((i) => `${i.label}${Math.round(stats[i.key])}`).join("、")}。押すと説明`} hitSlop={8}>
      <View style={s.metersHead}>
        <Text style={s.metersTitle}>ようす</Text>
        <View style={s.info}>
          <Text style={s.infoText}>?</Text>
        </View>
      </View>
      {STATS.map((i) => {
        const v = Math.max(0, Math.min(100, stats[i.key]));
        const low = v < LOW;
        return (
          <View key={i.key} style={s.meter}>
            <Text style={[s.meterLabel, low && { color: C.accentDark }]}>
              {i.label}
              {low ? " !" : ""}
            </Text>
            <View style={s.track}>
              <View style={[s.fill, { width: `${Math.max(3, v)}%`, backgroundColor: i.color }]} />
            </View>
          </View>
        );
      })}
    </Pressable>
  );
}

/** お世話の道具（トレイの中に並ぶ。枠はつけず、アイコンと名前だけ） */
export function CareButton({ id, label, badge, onPress, disabled }: { id: ActionId | "trick" | "outfit"; label: string; badge?: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [s.care, pressed && { opacity: 0.5 }, disabled && { opacity: 0.35 }]}
      accessibilityRole="button"
      accessibilityLabel={badge ? `${label}（${badge}）` : label}
    >
      <View style={s.careIcon}>
        {id === "trick" || id === "outfit" ? <UiIcon id={id} size={30} /> : <ActionIcon id={id} size={34} />}
        {badge ? <Text style={s.badge}>{badge}</Text> : null}
      </View>
      <Text style={s.careText} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

/** 3D の上に置く小さな道具（アイコンと名前だけ） */
export function RailButton({ icon, label, onPress, active }: { icon: UiIconId; label: string; onPress: () => void; active?: boolean }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [s.rail, pressed && { opacity: 0.5 }]} accessibilityRole="button" accessibilityLabel={label} hitSlop={6}>
      <View style={s.railIcon}>
        <UiIcon id={icon} size={24} active={active} />
      </View>
      <Text style={[s.railText, glow]}>{label}</Text>
    </Pressable>
  );
}

/** ほね（ポイント）の残り。押すとショップへ */
export function Points({ value, onPress }: { value: number; onPress?: () => void }) {
  return (
    <Pressable onPress={onPress} disabled={!onPress} style={({ pressed }) => [s.points, pressed && { opacity: 0.6 }]} accessibilityRole="button" accessibilityLabel={`ほね ${value}`} hitSlop={8}>
      <UiIcon id="bone" size={22} />
      <Text style={[s.pointsText, glow]}>{value.toLocaleString()}</Text>
    </Pressable>
  );
}

export type TabId = "home" | "outing" | "play" | "shop" | "album";
export const TABS: { id: TabId; label: string; icon: UiIconId; href: string }[] = [
  { id: "home", label: "おうち", icon: "home", href: "/home" },
  { id: "outing", label: "おでかけ", icon: "outing", href: "/outing" },
  { id: "play", label: "あそぶ", icon: "play", href: "/play" },
  { id: "shop", label: "ショップ", icon: "shop", href: "/shop" },
  { id: "album", label: "アルバム", icon: "album", href: "/album" },
];
/** まだ作っていないタブは出さない */
export const READY_TABS = new Set<TabId>(["home", "outing", "play", "shop", "album"]);

/** 下のタブ。上に細い線を1本だけ。今いる画面は文字を濃くし、上に短い線 */
export function TabBar({ current }: { current: TabId }) {
  const inset = useSafeAreaInsets();
  return (
    <View style={[s.tabs, { paddingBottom: Math.max(inset.bottom, 6) }]} accessibilityRole="tablist">
      {TABS.filter((t) => READY_TABS.has(t.id)).map((t) => {
        const on = t.id === current;
        return (
          <Pressable
            key={t.id}
            onPress={() => !on && router.replace(t.href as never)}
            style={({ pressed }) => [s.tab, pressed && { opacity: 0.6 }]}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            accessibilityLabel={t.label}
          >
            <View style={[s.tabMark, on && { backgroundColor: C.ink }]} />
            <UiIcon id={t.icon} size={24} active={on} color={on ? C.ink : C.sub} />
            <Text style={[s.tabText, on && s.tabOn]}>{t.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  meters: { width: 128, gap: 5 },
  metersHead: { flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 1 },
  metersTitle: { fontSize: T.tiny, fontWeight: "900", color: C.ink, letterSpacing: 2, ...glow },
  info: { width: 15, height: 15, borderRadius: 8, borderWidth: 1, borderColor: C.ink, alignItems: "center", justifyContent: "center" },
  infoText: { fontSize: 10, lineHeight: 12, fontWeight: "900", color: C.ink },
  meter: { gap: 2 },
  meterLabel: { fontSize: T.tiny, fontWeight: "800", color: C.ink, ...glow },
  track: { height: 3, backgroundColor: "rgba(59,42,32,0.16)" },
  fill: { height: 3 },
  care: { width: "25%", alignItems: "center", gap: 4, paddingVertical: 8 },
  careIcon: { width: 44, height: 40, alignItems: "center", justifyContent: "center" },
  careText: { fontSize: T.small - 1, fontWeight: "800", color: C.ink },
  badge: { position: "absolute", top: -2, right: -10, fontSize: 11, fontWeight: "900", color: C.accentDark },
  rail: { alignItems: "center", gap: 1, width: 52 },
  railIcon: { width: 40, height: 36, alignItems: "center", justifyContent: "center" },
  railText: { fontSize: T.tiny, fontWeight: "900", color: C.ink },
  points: { flexDirection: "row", alignItems: "center", gap: 4, minHeight: 36 },
  pointsText: { fontSize: T.body, fontWeight: "900", color: C.ink, fontVariant: ["tabular-nums"] },
  tabs: { flexDirection: "row", backgroundColor: C.bg, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: HAIR },
  tab: { flex: 1, alignItems: "center", gap: 2, minHeight: 50, paddingTop: 6 },
  tabMark: { position: "absolute", top: 0, width: 22, height: 2, backgroundColor: "transparent" },
  tabText: { fontSize: T.tiny, fontWeight: "700", color: C.sub },
  tabOn: { color: C.ink, fontWeight: "900" },
});
