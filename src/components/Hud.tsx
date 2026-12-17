/**
 * ゲーム画面の部品：ようすの輪（ステータス）、お世話のドック、右の道具の列、下のタブ。
 * どれも同じ角の丸み・影・文字の大きさでそろえる（src/lib/theme.ts）。
 */
import { router } from "expo-router";
import { useEffect, useRef } from "react";
import { Animated, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle } from "react-native-svg";
import type { ActionId } from "../lib/game";
import { C, SHADOW, SHADOW_S, T } from "../lib/theme";
import { ActionIcon, UiIcon, type UiIconId } from "./Icons";

const native = Platform.OS !== "web";

/** ようすの輪：まわりの輪が残りの量。少ないときは赤い点がゆれる */
export function StatRing({ icon, value, color, label }: { icon: ActionId; value: number; color: string; label: string }) {
  const r = 17;
  const len = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(100, value));
  const low = v < 25;
  const pulse = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!low) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 600, useNativeDriver: native }),
        Animated.timing(pulse, { toValue: 0, duration: 600, useNativeDriver: native }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [low, pulse]);
  return (
    <View style={s.ring} accessibilityLabel={`${label} ${Math.round(v)}`}>
      <Svg width={42} height={42} viewBox="0 0 42 42" style={StyleSheet.absoluteFill}>
        <Circle cx={21} cy={21} r={r} stroke="rgba(255,255,255,0.75)" strokeWidth={4} fill="rgba(255,255,255,0.92)" />
        <Circle
          cx={21}
          cy={21}
          r={r}
          stroke={color}
          strokeWidth={4}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={`${(len * v) / 100} ${len}`}
          transform="rotate(-90 21 21)"
        />
      </Svg>
      <View style={s.ringIcon} pointerEvents="none">
        <ActionIcon id={icon} size={22} />
      </View>
      {low ? <Animated.View style={[s.alert, { transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1.2] }) }] }]} /> : null}
    </View>
  );
}

/** お世話のボタン（下のドックに横一列） */
export function CareButton({ id, label, badge, onPress, disabled }: { id: ActionId; label: string; badge?: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [s.care, pressed && s.pressed, disabled && { opacity: 0.4 }]}
      accessibilityRole="button"
      accessibilityLabel={badge ? `${label}（${badge}）` : label}
    >
      <View style={s.careIcon}>
        <ActionIcon id={id} size={30} />
        {badge ? (
          <View style={s.badge}>
            <Text style={s.badgeText}>{badge}</Text>
          </View>
        ) : null}
      </View>
      <Text style={s.careText} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

/** 3D の右端にたてに並ぶ道具（文字つきの丸いボタン） */
export function RailButton({ icon, label, onPress, active }: { icon: UiIconId; label: string; onPress: () => void; active?: boolean }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [s.rail, pressed && s.pressed]} accessibilityRole="button" accessibilityLabel={label} hitSlop={4}>
      <View style={[s.railIcon, active && { backgroundColor: C.accentSoft }]}>
        <UiIcon id={icon} size={24} active={active} />
      </View>
      <Text style={s.railText}>{label}</Text>
    </Pressable>
  );
}

/** ほね（ポイント）の残り。押すとショップへ */
export function Points({ value, onPress }: { value: number; onPress?: () => void }) {
  return (
    <Pressable onPress={onPress} disabled={!onPress} style={({ pressed }) => [s.points, pressed && s.pressed]} accessibilityRole="button" accessibilityLabel={`ほね ${value}`}>
      <UiIcon id="bone" size={24} />
      <Text style={s.pointsText}>{value.toLocaleString()}</Text>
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

/** 下のタブ。今いる画面はさし色で示す */
export function TabBar({ current }: { current: TabId }) {
  const inset = useSafeAreaInsets();
  return (
    <View style={[s.tabs, { paddingBottom: Math.max(inset.bottom, 8) }]} accessibilityRole="tablist">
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
            <UiIcon id={t.icon} size={26} active={on} color={on ? C.ink : C.sub} />
            <Text style={[s.tabText, on && s.tabOn]}>{t.label}</Text>
            {on ? <View style={s.tabDot} /> : null}
          </Pressable>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  pressed: { transform: [{ scale: 0.93 }] },
  ring: { width: 42, height: 42, alignItems: "center", justifyContent: "center" },
  ringIcon: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, alignItems: "center", justifyContent: "center", zIndex: 1 },
  alert: { zIndex: 2,  position: "absolute", top: -1, right: -1, width: 12, height: 12, borderRadius: 6, backgroundColor: C.accentDark, borderWidth: 2, borderColor: "#fff" },
  care: { flex: 1, alignItems: "center", gap: 4, paddingVertical: 2 },
  careIcon: { width: 50, height: 50, borderRadius: 18, backgroundColor: C.bg, alignItems: "center", justifyContent: "center" },
  careText: { fontSize: T.tiny + 1, fontWeight: "800", color: C.ink },
  badge: { position: "absolute", top: -5, right: -7, minWidth: 22, height: 18, paddingHorizontal: 5, borderRadius: 9, backgroundColor: C.accent, alignItems: "center", justifyContent: "center", borderWidth: 2, borderColor: "#fff" },
  badgeText: { fontSize: 10, fontWeight: "900", color: "#fff" },
  rail: { alignItems: "center", gap: 2, width: 56 },
  railIcon: { width: 46, height: 46, borderRadius: 23, backgroundColor: "rgba(255,255,255,0.94)", alignItems: "center", justifyContent: "center", ...SHADOW_S },
  railText: { fontSize: T.tiny, fontWeight: "900", color: C.ink, textShadowColor: "rgba(255,255,255,0.9)", textShadowRadius: 4 },
  points: { flexDirection: "row", alignItems: "center", gap: 4, height: 40, paddingLeft: 8, paddingRight: 14, borderRadius: 20, backgroundColor: "rgba(255,255,255,0.94)", ...SHADOW_S },
  pointsText: { fontSize: T.body, fontWeight: "900", color: C.ink, fontVariant: ["tabular-nums"] },
  tabs: { flexDirection: "row", backgroundColor: "#fff", paddingTop: 8, borderTopLeftRadius: 24, borderTopRightRadius: 24, ...SHADOW },
  tab: { flex: 1, alignItems: "center", gap: 2, minHeight: 48 },
  tabText: { fontSize: T.tiny, fontWeight: "800", color: C.sub },
  tabOn: { color: C.ink },
  tabDot: { width: 5, height: 5, borderRadius: 3, backgroundColor: C.accent, marginTop: 1 },
});
