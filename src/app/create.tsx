import { router } from "expo-router";
import { useState } from "react";
import { Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { BREED_ART } from "../components/breedArt";
import { BackButton, Button } from "../components/ui";
import { BREEDS, type Breed } from "../lib/breeds";
import { createPet } from "../lib/game";
import { hasServer } from "../lib/server";
import { usePet } from "../lib/store";
import { C, HAIR, R, T } from "../lib/theme";

/**
 * 子犬をむかえる：犬種をえらぶ → なまえをつける。
 * 「写真から」は photo.tsx（写真の毛色で塗り替える。サーバーがあれば専用の3Dモデルも頼める）。
 */
export default function Create() {
  const { setPet } = usePet();
  const [breed, setBreed] = useState<Breed | null>(null);
  const [name, setName] = useState("");

  const welcome = () => {
    if (!breed) return;
    const n = name.trim() || "ちっち";
    setPet(createPet(n, breed.traits, null, breed.id));
    router.replace("/home");
  };

  if (!breed) {
    return (
      <SafeAreaView style={s.root}>
        <ScrollView contentContainerStyle={s.scroll}>
          <BackButton label="" onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))} />
          <Text style={s.step}>1 / 2</Text>
          <Text style={s.h1}>どの子をむかえる？</Text>
          <Text style={s.body}>みんな生後2か月。本当の時間といっしょに、おとなになっていきます。</Text>
          <View style={s.list}>
            {BREEDS.map((b) => (
              <Pressable key={b.id} testID={`breed-${b.id}`} onPress={() => setBreed(b)} style={({ pressed }) => [s.row, pressed && { opacity: 0.6 }]} accessibilityRole="button" accessibilityLabel={`${b.label}の${b.sex}。${b.catch}`}>
                <Image source={BREED_ART[b.id]} style={s.thumb} resizeMode="cover" />
                <View style={s.rowText}>
                  <Text style={s.breed}>{b.label}</Text>
                  <Text style={s.catch}>{b.catch}</Text>
                  <Text style={s.sex}>{b.sex}・生後2か月</Text>
                </View>
                <Text style={s.chev}>›</Text>
              </Pressable>
            ))}
            {hasServer ? (
              <Pressable testID="breed-photo" onPress={() => router.push("/photo")} style={({ pressed }) => [s.row, pressed && { opacity: 0.6 }]} accessibilityRole="button" accessibilityLabel="写真から。うちの子の写真の毛色で、子犬をむかえます">
                <View style={[s.thumb, s.soonThumb]}>
                  <Text style={s.soonIcon}>＋</Text>
                </View>
                <View style={s.rowText}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                    <Text style={s.breed}>写真から</Text>
                    <Text style={s.tag}>試験中</Text>
                  </View>
                  <Text style={s.catch}>うちの子の写真の毛色で、子犬をむかえます。</Text>
                </View>
                <Text style={s.chev}>›</Text>
              </Pressable>
            ) : (
              // 写真のサーバーがない版（いまの TestFlight）：見せるだけで選べない
              <View testID="breed-photo-soon" style={[s.row, s.soon]} accessibilityRole="button" accessibilityState={{ disabled: true }} accessibilityLabel="写真から生成。開発中のため、まだ選べません">
                <View style={[s.thumb, s.soonThumb]}>
                  <Text style={s.soonIcon}>＋</Text>
                </View>
                <View style={s.rowText}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                    <Text style={[s.breed, { color: C.sub }]}>写真から生成</Text>
                    <Text style={s.tag}>開発中</Text>
                  </View>
                  <Text style={s.catch}>うちの子の写真から、そっくりな3Dの子をつくる機能を準備しています。</Text>
                </View>
              </View>
            )}
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={s.root}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled">
          <BackButton label="" onPress={() => setBreed(null)} />
          <Text style={s.step}>2 / 2</Text>
          {/* web では Image に aspectRatio が効かず画像の元の高さになるので、枠で比率を決めて中に敷く */}
          <View style={s.hero}>
            <Image source={BREED_ART[breed.id]} style={s.fill} resizeMode="cover" />
          </View>
          {/* 長い犬種名（ミニチュアダックスフンド）が1文字だけ次の行に落ちないよう、少し小さく */}
          <Text style={[s.h1, breed.label.length > 11 && s.h1Long]}>{breed.label}</Text>
          <Text style={s.sexBig}>{breed.sex}・生後2か月</Text>
          <Text style={s.body}>{breed.blurb}</Text>
          <View style={s.facts}>
            {breed.facts.map(([k, v], i) => (
              <View key={k} style={[s.fact, i > 0 && s.factLine]}>
                <Text style={s.factK}>{k}</Text>
                <Text style={s.factV}>{v}</Text>
              </View>
            ))}
          </View>
          <Text style={s.label}>なまえ</Text>
          <TextInput testID="name-input" value={name} onChangeText={setName} placeholder="ちっち" placeholderTextColor="#C2AFA2" style={s.input} maxLength={12} returnKeyType="done" accessibilityLabel="なまえ" onSubmitEditing={welcome} />
          <Button testID="welcome" label="この子をむかえる" onPress={welcome} style={{ marginTop: 10 }} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  scroll: { paddingHorizontal: 24, paddingTop: 8, paddingBottom: 48, gap: 8, maxWidth: 560, width: "100%", alignSelf: "center" },
  step: { fontSize: 12, fontWeight: "800", color: C.sub, letterSpacing: 2, marginTop: 4 },
  h1: { fontSize: 28, lineHeight: 36, fontWeight: "900", color: C.ink },
  h1Long: { fontSize: 24, lineHeight: 34 },
  body: { fontSize: T.body, lineHeight: 24, color: C.ink },
  list: { marginTop: 14, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: HAIR },
  row: { flexDirection: "row", gap: 16, alignItems: "center", paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: HAIR },
  thumb: { width: 96, height: 96, borderRadius: R.m, backgroundColor: C.wall },
  rowText: { flex: 1, gap: 3 },
  breed: { fontSize: T.h3 - 1, fontWeight: "900", color: C.ink },
  catch: { fontSize: T.small, lineHeight: 19, color: C.sub },
  sex: { fontSize: 12, fontWeight: "700", color: C.ink, opacity: 0.7, marginTop: 2 },
  chev: { fontSize: 26, color: C.sub, fontWeight: "300" },
  soon: { opacity: 0.85 },
  soonThumb: { backgroundColor: "transparent", borderWidth: 1, borderStyle: "dashed", borderColor: "#C9B6A4", alignItems: "center", justifyContent: "center" },
  soonIcon: { fontSize: 30, color: "#C9B6A4", fontWeight: "300" },
  tag: { fontSize: 11, fontWeight: "900", color: C.sub, borderWidth: 1, borderColor: C.sub, borderRadius: R.s, paddingHorizontal: 6, paddingVertical: 1, overflow: "hidden" },
  fill: { width: "100%", height: "100%" },
  hero: { width: "100%", aspectRatio: 1, overflow: "hidden", borderRadius: R.m, backgroundColor: C.wall, marginTop: 6, marginBottom: 8 },
  sexBig: { fontSize: T.small, fontWeight: "700", color: C.sub, marginBottom: 4 },
  facts: { flexDirection: "row", marginTop: 10, borderTopWidth: StyleSheet.hairlineWidth, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: HAIR, paddingVertical: 12 },
  fact: { flex: 1, gap: 3, paddingHorizontal: 8 },
  factLine: { borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: HAIR },
  factK: { fontSize: 11, fontWeight: "800", color: C.sub },
  factV: { fontSize: T.small, fontWeight: "900", color: C.ink },
  label: { fontSize: 12, fontWeight: "900", color: C.sub, letterSpacing: 2, marginTop: 18 },
  input: { borderBottomWidth: 2, borderBottomColor: C.ink, fontSize: 22, fontWeight: "800", paddingHorizontal: 2, minHeight: 52, color: C.ink },
});
