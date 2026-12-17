/**
 * ショップ：ほね（アプリ内のポイント）で、おやつ・きせかえ・おへやの物と交換する。ガチャもここ。
 * 本物のお金はかからない（ストアの課金は入れていない）。
 */
import { Redirect, router } from "expo-router";
import { useState } from "react";
import { Animated, Easing, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Svg, { Circle, Defs, Ellipse, LinearGradient, Path, Rect, Stop } from "react-native-svg";
import { Points, TabBar } from "../components/Hud";
import { UiIcon } from "../components/Icons";
import { ItemArt, Stars } from "../components/ItemArt";
import { Button } from "../components/ui";
import { outfitById } from "../lib/outfits";
import { buy, DUP_REFUND, gacha, GACHA_ODDS, GACHA_PRICE, isOwned, place, SHOP, type ShopItem, type ShopKind, type ShopResult } from "../lib/shop";
import { usePet } from "../lib/store";
import { C, R, SHADOW, SHADOW_S, T } from "../lib/theme";

type Tab = "gacha" | ShopKind;
const TABS: { id: Tab; label: string }[] = [
  { id: "gacha", label: "ガチャ" },
  { id: "snack", label: "おやつ" },
  { id: "outfit", label: "きせかえ" },
  { id: "room", label: "おへや" },
];
const native = Platform.OS !== "web";

export default function Shop() {
  const { ready, pet, setPet } = usePet();
  const [tab, setTab] = useState<Tab>("gacha");
  const [confirm, setConfirm] = useState<ShopItem | null>(null);
  const [got, setGot] = useState<ShopResult | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [shake] = useState(() => new Animated.Value(0));
  const [spinning, setSpinning] = useState(false);

  if (!ready) return null;
  if (!pet) return <Redirect href="/" />;

  const pull = () => {
    const r = gacha(pet);
    if (!r.ok) return setMsg(r.say);
    setSpinning(true);
    shake.setValue(0);
    Animated.sequence([
      Animated.timing(shake, { toValue: 1, duration: 900, easing: Easing.linear, useNativeDriver: native }),
      Animated.timing(shake, { toValue: 0, duration: 0, useNativeDriver: native }),
    ]).start(() => {
      setSpinning(false);
      setPet(r.pet);
      setGot(r);
    });
  };

  const doBuy = (item: ShopItem) => {
    setConfirm(null);
    const r = buy(pet, item.id);
    if (!r.ok) return setMsg(r.say);
    setPet(r.pet);
    setGot(r);
  };

  const giveNow = (id: string) => {
    setGot(null);
    router.replace({ pathname: "/home", params: { give: id } });
  };

  const items = tab === "gacha" ? [] : SHOP.filter((i) => i.kind === tab);
  const wiggle = shake.interpolate({ inputRange: [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 1], outputRange: ["0deg", "-6deg", "6deg", "-6deg", "6deg", "-4deg", "4deg", "-2deg", "2deg", "0deg"] });

  return (
    <SafeAreaView style={s.root} edges={["top", "left", "right"]}>
      <View style={s.head}>
        <Text style={s.h1}>ショップ</Text>
        <Points value={pet.wallet.bones} />
      </View>
      <View style={s.tabs} accessibilityRole="tablist">
        {TABS.map((t) => (
          <Pressable key={t.id} onPress={() => setTab(t.id)} style={[s.tab, tab === t.id && s.tabOn]} accessibilityRole="tab" accessibilityState={{ selected: tab === t.id }} accessibilityLabel={t.label}>
            <Text style={[s.tabText, tab === t.id && s.tabTextOn]}>{t.label}</Text>
          </Pressable>
        ))}
      </View>

      <ScrollView contentContainerStyle={s.scroll}>
        {tab === "gacha" ? (
          <View style={s.gachaCard}>
            <Text style={s.gachaTitle}>わんわんガチャ</Text>
            <Text style={s.gachaLead}>ガチャでしか出ない首輪・ベッド・おもちゃも入っています</Text>
            <Animated.View style={{ transform: [{ rotate: wiggle }] }}>
              <Machine />
            </Animated.View>
            <View style={s.odds}>
              {([3, 2, 1] as const).map((r) => (
                <View key={r} style={s.oddsRow}>
                  <Stars n={r} />
                  <Text style={s.oddsText}>{GACHA_ODDS[r]}%</Text>
                </View>
              ))}
            </View>
            <Pressable onPress={pull} disabled={spinning} style={({ pressed }) => [s.pull, (pressed || spinning) && { transform: [{ translateY: 3 }], boxShadow: "0px 1px 0px #E85E3D" }]} accessibilityRole="button" accessibilityLabel={`ガチャを1回まわす（ほね${GACHA_PRICE}）`}>
              <Text style={s.pullText}>{spinning ? "ガラガラ…" : "1回まわす"}</Text>
              <View style={s.pullPrice}>
                <UiIcon id="bone" size={20} />
                <Text style={s.pullPriceText}>{GACHA_PRICE}</Text>
              </View>
            </Pressable>
            <Text style={s.small}>もう持っているものが出たら、ほね{DUP_REFUND}こにかわります。おやつは何こでも。</Text>
          </View>
        ) : (
          <View style={s.grid}>
            {items.map((i) => (
              <ItemCard key={i.id} item={i} pet={pet} onBuy={() => setConfirm(i)} onAction={(text) => setMsg(text)} setPet={setPet} />
            ))}
          </View>
        )}
        <View style={s.earn}>
          <Text style={s.earnH}>ほねのため方</Text>
          <Text style={s.earnB}>・毎日はじめて会いに来ると 30〜70（つづけて来るほど多い）</Text>
          <Text style={s.earnB}>・お世話1回で 2（1日 30 まで）・おでかけで 10＋見つけたもの1つにつき 5</Text>
          <Text style={s.earnB}>・「できたこと」を1つ達成するたびに 30</Text>
          <Text style={s.small}>ほねはアプリの中だけのポイントです。お金はかかりません。</Text>
        </View>
      </ScrollView>
      <TabBar current="shop" />

      {/* 交換の確認 */}
      <Modal visible={!!confirm} transparent animationType="fade" onRequestClose={() => setConfirm(null)}>
        <View style={s.back}>
          {confirm ? (
            <View style={s.modal} accessibilityViewIsModal>
              <View style={s.modalArt}>
                <ItemArt item={confirm} size={110} />
              </View>
              <Text style={s.modalH}>{confirm.label}</Text>
              <Text style={s.modalB}>{confirm.text}</Text>
              <View style={s.priceRow}>
                <UiIcon id="bone" size={22} />
                <Text style={s.priceBig}>{confirm.price}</Text>
                <Text style={s.modalB}>（のこり {pet.wallet.bones - (confirm.price ?? 0)}）</Text>
              </View>
              <View style={{ flexDirection: "row", gap: 10, alignSelf: "stretch" }}>
                <Button label="やめる" kind="ghost" style={{ flex: 1 }} onPress={() => setConfirm(null)} />
                <Button label="交換する" style={{ flex: 1 }} onPress={() => doBuy(confirm)} />
              </View>
            </View>
          ) : null}
        </View>
      </Modal>

      {/* 手に入れた */}
      <Modal visible={!!got} transparent animationType="fade" onRequestClose={() => setGot(null)}>
        <View style={s.back}>
          {got?.item ? (
            <View style={s.modal} accessibilityViewIsModal>
              <Text style={s.kicker}>{got.dup ? "もう持っていた" : "ゲット！"}</Text>
              <View style={[s.modalArt, got.item.rarity === 3 && { backgroundColor: C.goldSoft }]}>
                {got.item.rarity === 3 ? <Rays /> : null}
                <ItemArt item={got.item} size={130} />
              </View>
              <Stars n={got.item.rarity} size={18} />
              <Text style={s.modalH}>{got.item.label}</Text>
              <Text style={s.modalB}>{got.dup ? got.say : got.item.text}</Text>
              {tab === "gacha" && got.item.kind === "snack" ? (
                <Pressable onPress={() => giveNow(got.item!.id)} accessibilityRole="button" accessibilityLabel="すぐあげる">
                  <Text style={s.link}>すぐ{pet.name}にあげる ›</Text>
                </Pressable>
              ) : null}
              <View style={{ flexDirection: "row", gap: 10, alignSelf: "stretch" }}>
                <Button label="とじる" kind="ghost" style={{ flex: 1 }} onPress={() => setGot(null)} />
                {tab === "gacha" ? (
                  <Button
                    label="もう1回"
                    style={{ flex: 1 }}
                    onPress={() => {
                      setGot(null);
                      setTimeout(pull, 250);
                    }}
                  />
                ) : got.item.kind === "snack" ? (
                  <Button label="すぐあげる" style={{ flex: 1 }} onPress={() => giveNow(got.item!.id)} />
                ) : null}
              </View>
            </View>
          ) : null}
        </View>
      </Modal>

      {/* ちょっとしたお知らせ */}
      <Modal visible={!!msg} transparent animationType="fade" onRequestClose={() => setMsg(null)}>
        <Pressable style={s.back} onPress={() => setMsg(null)}>
          <View style={[s.modal, { paddingVertical: 26 }]}>
            <Text style={s.modalH}>{msg}</Text>
            <Button label="OK" style={{ alignSelf: "stretch" }} onPress={() => setMsg(null)} />
          </View>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}

function ItemCard({ item, pet, onBuy, onAction, setPet }: { item: ShopItem; pet: NonNullable<ReturnType<typeof usePet>["pet"]>; onBuy: () => void; onAction: (t: string) => void; setPet: ReturnType<typeof usePet>["setPet"] }) {
  const owned = item.kind !== "snack" && isOwned(pet, item.id);
  const stock = item.kind === "snack" ? pet.snacks[item.id] ?? 0 : 0;
  const outfit = item.kind === "outfit" ? outfitById(item.id) : null;
  const wearing = !!outfit && pet.outfit[outfit.kind] === item.id;
  const placed = item.slot ? pet.room[item.slot] === item.id : false;

  let action: { label: string; on?: boolean; press: () => void } | null = null;
  if (item.kind === "snack" && stock > 0) action = { label: "あげる", press: () => router.replace({ pathname: "/home", params: { give: item.id } }) };
  if (owned && outfit) action = wearing ? { label: "きている", on: true, press: () => setPet((p) => ({ ...p, outfit: { ...p.outfit, [outfit.kind]: null } })) } : { label: "きせる", press: () => setPet((p) => ({ ...p, outfit: { ...p.outfit, [outfit.kind]: item.id } })) };
  if (owned && item.slot) {
    const slot = item.slot;
    action = placed ? { label: "おいてある", on: true, press: () => setPet((p) => place(p, slot, null)) } : { label: "へやにおく", press: () => (setPet((p) => place(p, slot, item.id)), onAction(`${item.label}を、おへやに置いたよ`)) };
  }

  return (
    <View style={s.card}>
      <View style={[s.cardArt, { backgroundColor: tint(item.color) }]}>
        <ItemArt item={item} size={78} />
        {stock > 0 ? (
          <View style={s.stock}>
            <Text style={s.stockText}>×{stock}</Text>
          </View>
        ) : null}
        {item.price === null ? (
          <View style={s.limited}>
            <Text style={s.limitedText}>ガチャ限定</Text>
          </View>
        ) : null}
      </View>
      <Text style={s.cardH} numberOfLines={1}>
        {item.label}
      </Text>
      <Text style={s.cardB} numberOfLines={2}>
        {item.text}
      </Text>
      <View style={s.cardFoot}>
        {action ? (
          <Pressable onPress={action.press} style={[s.act, action.on && s.actOn]} accessibilityRole="button" accessibilityLabel={`${item.label}を${action.label}`}>
            <Text style={[s.actText, action.on && s.actTextOn]}>{action.label}</Text>
          </Pressable>
        ) : null}
        {!owned && item.price !== null ? (
          <Pressable onPress={onBuy} style={s.buy} accessibilityRole="button" accessibilityLabel={`${item.label}を ほね${item.price}で交換`}>
            <UiIcon id="bone" size={18} />
            <Text style={s.buyText}>{item.price}</Text>
          </Pressable>
        ) : null}
        {!owned && item.price === null ? <Text style={s.cardB}>ガチャで出るよ</Text> : null}
      </View>
    </View>
  );
}

/** 品物の色を、ごく薄くして背景に */
function tint(hex = "#E8C9A8") {
  const n = parseInt(hex.slice(1), 16);
  const m = (v: number) => Math.round(v + (255 - v) * 0.78);
  return `rgb(${m((n >> 16) & 255)},${m((n >> 8) & 255)},${m(n & 255)})`;
}

/** ガチャの機械 */
function Machine() {
  return (
    <Svg width={190} height={210} viewBox="0 0 190 210">
      <Defs>
        <LinearGradient id="glass" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#F4FBFF" />
          <Stop offset="1" stopColor="#CFE9FB" />
        </LinearGradient>
      </Defs>
      <Ellipse cx={95} cy={200} rx={70} ry={7} fill="rgba(90,62,46,0.12)" />
      <Rect x={38} y={112} width={114} height={84} rx={16} fill="#FF7A59" stroke="#5A3E2E" strokeWidth={3} />
      <Rect x={50} y={124} width={90} height={14} rx={7} fill="#FFE6DC" />
      <Circle cx={95} cy={164} r={18} fill="#FFF4E4" stroke="#5A3E2E" strokeWidth={3} />
      <Path d="M83 164 h24" stroke="#5A3E2E" strokeWidth={5} strokeLinecap="round" />
      <Rect x={122} y={168} width={20} height={18} rx={5} fill="#3B2A20" />
      <Circle cx={95} cy={70} r={60} fill="url(#glass)" stroke="#5A3E2E" strokeWidth={3} />
      {[
        [70, 92, "#FFB627"],
        [100, 100, "#FF6B8B"],
        [124, 84, "#4FB3E8"],
        [84, 64, "#86C8B4"],
        [114, 56, "#8C7CF0"],
        [62, 62, "#F4A6B8"],
        [96, 34, "#F6CF45"],
      ].map(([x, y, f]) => (
        <G2 key={`${x}${y}`} x={x as number} y={y as number} fill={f as string} />
      ))}
      <Path d="M58 40 q12 -18 34 -22" stroke="#fff" strokeWidth={6} strokeLinecap="round" fill="none" opacity={0.8} />
      <Rect x={80} y={4} width={30} height={10} rx={5} fill="#FF7A59" stroke="#5A3E2E" strokeWidth={3} />
    </Svg>
  );
}

/** カプセル（上半分が色、下半分が白） */
function G2({ x, y, fill }: { x: number; y: number; fill: string }) {
  return (
    <>
      <Circle cx={x} cy={y} r={13} fill="#FFFFFF" stroke="#5A3E2E" strokeWidth={2.2} />
      <Path d={`M${x - 13} ${y} a13 13 0 0 1 26 0 z`} fill={fill} stroke="#5A3E2E" strokeWidth={2.2} strokeLinejoin="round" />
    </>
  );
}

/** ★3のときの、うしろの光 */
function Rays() {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 160 160" style={StyleSheet.absoluteFill}>
      {Array.from({ length: 12 }, (_, i) => (
        <Path key={i} d="M80 80 L74 0 L86 0 Z" fill="#FFD66B" opacity={0.55} transform={`rotate(${i * 30} 80 80)`} />
      ))}
    </Svg>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  head: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 20, paddingTop: 8 },
  h1: { fontSize: 28, fontWeight: "900", color: C.ink },
  tabs: { flexDirection: "row", marginHorizontal: 16, marginTop: 12, backgroundColor: "#F3E4D3", borderRadius: 999, padding: 4 },
  tab: { flex: 1, alignItems: "center", justifyContent: "center", minHeight: 40, borderRadius: 999 },
  tabOn: { backgroundColor: "#fff", ...SHADOW_S },
  tabText: { fontSize: T.small + 1, fontWeight: "800", color: C.sub },
  tabTextOn: { color: C.ink, fontWeight: "900" },
  scroll: { padding: 16, paddingBottom: 32, gap: 16, maxWidth: 560, width: "100%", alignSelf: "center" },

  gachaCard: { backgroundColor: "#fff", borderRadius: R.l, padding: 18, alignItems: "center", gap: 10, ...SHADOW_S },
  gachaTitle: { fontSize: T.h2 + 2, fontWeight: "900", color: C.ink },
  gachaLead: { fontSize: T.small, color: C.sub, textAlign: "center" },
  odds: { flexDirection: "row", gap: 14 },
  oddsRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  oddsText: { fontSize: T.small, fontWeight: "800", color: C.sub },
  pull: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 12, alignSelf: "stretch", minHeight: 58, borderRadius: 999, backgroundColor: C.accent, boxShadow: "0px 4px 0px #E85E3D" },
  pullText: { fontSize: T.h3 + 1, fontWeight: "900", color: "#fff" },
  pullPrice: { flexDirection: "row", alignItems: "center", gap: 2, backgroundColor: "#fff", borderRadius: 999, paddingLeft: 6, paddingRight: 10, paddingVertical: 3 },
  pullPriceText: { fontSize: T.body, fontWeight: "900", color: C.ink },
  small: { fontSize: T.tiny + 1, color: C.sub, lineHeight: 17, textAlign: "center" },

  grid: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  card: { width: "47.8%", backgroundColor: "#fff", borderRadius: R.m + 2, padding: 10, gap: 4, ...SHADOW_S },
  cardArt: { height: 104, borderRadius: R.m - 2, alignItems: "center", justifyContent: "center", marginBottom: 4 },
  stock: { position: "absolute", top: 6, right: 6, backgroundColor: C.ink, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 },
  stockText: { color: "#fff", fontSize: T.tiny, fontWeight: "900" },
  limited: { position: "absolute", top: 6, left: 6, backgroundColor: C.gold, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 },
  limitedText: { color: "#fff", fontSize: T.tiny - 1, fontWeight: "900" },
  cardH: { fontSize: T.body, fontWeight: "900", color: C.ink },
  cardB: { fontSize: T.tiny + 1, color: C.sub, lineHeight: 16, minHeight: 32 },
  cardFoot: { flexDirection: "row", gap: 6, marginTop: 4, alignItems: "center" },
  buy: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 3, minHeight: 38, borderRadius: 999, backgroundColor: C.goldSoft, borderWidth: 2, borderColor: C.gold },
  buyText: { fontSize: T.body, fontWeight: "900", color: C.ink },
  act: { flex: 1, alignItems: "center", justifyContent: "center", minHeight: 38, borderRadius: 999, backgroundColor: C.accent },
  actOn: { backgroundColor: C.accentSoft },
  actText: { fontSize: T.small, fontWeight: "900", color: "#fff" },
  actTextOn: { color: C.accentDark },

  earn: { backgroundColor: "#fff", borderRadius: R.l, padding: 16, gap: 4, ...SHADOW_S },
  earnH: { fontSize: T.h3, fontWeight: "900", color: C.ink, marginBottom: 2 },
  earnB: { fontSize: T.small, color: C.ink, lineHeight: 20 },

  back: { flex: 1, backgroundColor: C.scrim, alignItems: "center", justifyContent: "center", padding: 24 },
  modal: { backgroundColor: "#fff", borderRadius: 28, padding: 22, alignItems: "center", gap: 10, width: "100%", maxWidth: 380, ...SHADOW },
  modalArt: { width: 160, height: 160, borderRadius: 80, backgroundColor: C.bg, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  kicker: { fontSize: 13, fontWeight: "900", color: C.accent, letterSpacing: 2 },
  modalH: { fontSize: T.h2 + 2, fontWeight: "900", color: C.ink, textAlign: "center" },
  modalB: { fontSize: T.body, color: C.sub, textAlign: "center", lineHeight: 22 },
  link: { fontSize: T.body, fontWeight: "900", color: C.accent, paddingVertical: 4 },
  priceRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  priceBig: { fontSize: T.h2 + 4, fontWeight: "900", color: C.ink },
});
