import * as ImagePicker from "expo-image-picker";
import { router } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Puppy } from "../components/Puppy";
import { Button, Chip } from "../components/ui";
import { analyzeDog, prepareImage } from "../lib/analyze";
import { COAT_COLORS, DEFAULT_TRAITS, PRESETS } from "../lib/defaults";
import { createPet } from "../lib/game";
import { usePet } from "../lib/store";
import { C } from "../lib/theme";
import type { DogTraits } from "../lib/types";

type Step = "photo" | "analyzing" | "adjust";

const OPTIONS: { key: keyof DogTraits; label: string; items: [string, string][] }[] = [
  { key: "pattern", label: "模様", items: [["solid", "単色"], ["chest", "胸元が白"], ["mask", "顔に白ライン"], ["saddle", "背中が濃い"], ["spots", "ぶち"], ["tricolor", "3色"]] },
  { key: "earType", label: "耳", items: [["erect", "立ち耳"], ["semi", "半立ち"], ["floppy", "たれ耳"]] },
  { key: "muzzle", label: "鼻先", items: [["short", "短い"], ["medium", "ふつう"], ["long", "長い"]] },
  { key: "fur", label: "毛質", items: [["smooth", "なめらか"], ["fluffy", "ふわふわ"], ["curly", "くるくる"]] },
  { key: "tail", label: "しっぽ", items: [["curled", "巻き尾"], ["straight", "まっすぐ"], ["short", "短い"]] },
  { key: "sizeClass", label: "大きさ", items: [["small", "小型"], ["medium", "中型"], ["large", "大型"]] },
];

export default function Create() {
  const { setPet } = usePet();
  const [step, setStep] = useState<Step>("photo");
  const [photo, setPhoto] = useState<string | null>(null);
  const [traits, setTraits] = useState<DogTraits>(DEFAULT_TRAITS);
  const [note, setNote] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);

  const pick = async (from: "camera" | "library") => {
    setError(null);
    try {
      const perm = from === "camera" ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        setError(from === "camera" ? "カメラの使用が許可されていません。設定アプリから許可してください。" : "写真へのアクセスが許可されていません。設定アプリから許可してください。");
        return;
      }
      const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ["images"], allowsEditing: true, aspect: [1, 1], quality: 0.9 };
      const res = from === "camera" ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
      if (res.canceled || !res.assets[0]) return;
      setStep("analyzing");
      const img = await prepareImage(res.assets[0].uri);
      setPhoto(img.dataUri);
      const result = await analyzeDog(img);
      setTraits(result.traits);
      setNote(result.traits.isDog ? result.note ?? null : "わんちゃんが見つかりませんでした。別の写真を選ぶか、下で見た目を調整してください。");
      setStep("adjust");
    } catch (e) {
      console.warn(e);
      setError("写真を読み込めませんでした。もう一度お試しください。");
      setStep("photo");
    }
  };

  const usePreset = (t: DogTraits) => {
    setTraits(t);
    setPhoto(null);
    setNote(null);
    setStep("adjust");
  };

  const set = <K extends keyof DogTraits>(k: K, v: DogTraits[K]) => setTraits((t) => ({ ...t, [k]: v }));

  const welcome = () => {
    const n = name.trim() || "ちっち";
    setPet(createPet(n, traits, photo));
    router.replace("/home");
  };

  if (step === "analyzing") {
    return (
      <SafeAreaView style={[s.root, s.center]}>
        {photo && <Image source={{ uri: photo }} style={s.thumbBig} />}
        <ActivityIndicator color={C.accent} size="large" style={{ marginTop: 24 }} />
        <Text style={s.h2}>子犬のころの姿を思い出しています…</Text>
        <Text style={s.sub}>毛色・耳のかたち・顔立ちを読み取り中</Text>
      </SafeAreaView>
    );
  }

  if (step === "photo") {
    return (
      <SafeAreaView style={s.root}>
        <ScrollView contentContainerStyle={s.scroll}>
          <Pressable onPress={() => router.back()} accessibilityRole="button" style={s.back}>
            <Text style={s.backText}>‹ もどる</Text>
          </Pressable>
          <Text style={s.h1}>うちの子の写真をえらぶ</Text>
          <Text style={s.body}>顔と体がはっきり写った写真がおすすめです。アルバムにない昔の写真は、プリントをそのまま撮影してください。</Text>
          <View style={s.bigBtns}>
            <Pressable style={[s.bigBtn, { backgroundColor: C.accent }]} onPress={() => pick("camera")} accessibilityRole="button">
              <Text style={s.bigBtnIcon}>●</Text>
              <Text style={[s.bigBtnText, { color: "#fff" }]}>カメラで撮る</Text>
            </Pressable>
            <Pressable style={s.bigBtn} onPress={() => pick("library")} accessibilityRole="button">
              <Text style={[s.bigBtnIcon, { color: C.accent }]}>▦</Text>
              <Text style={s.bigBtnText}>アルバムから選ぶ</Text>
            </Pressable>
          </View>
          {error && <Text style={s.error}>{error}</Text>}
          <Text style={[s.h2, { marginTop: 12 }]}>写真がなくても試せます</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
            {PRESETS.map((p, i) => (
              <Pressable key={p.label} onPress={() => usePreset(p.traits)} style={s.preset} accessibilityRole="button" accessibilityLabel={p.label}>
                <Puppy traits={p.traits} stage={1} size={96} uid={`pr${i}`} mood="normal" />
                <Text style={s.presetText}>{p.label}</Text>
              </Pressable>
            ))}
          </ScrollView>
          <Text style={s.privacy}>写真は見た目の読み取りだけに使い、端末内に保存されます。</Text>
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={s.root}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled">
          <Pressable onPress={() => setStep("photo")} accessibilityRole="button" style={s.back}>
            <Text style={s.backText}>‹ 写真をえらびなおす</Text>
          </Pressable>
          <Text style={s.h1}>この子で合ってる？</Text>
          <View style={s.compare}>
            {photo && (
              <View style={s.compareSide}>
                <Image source={{ uri: photo }} style={s.thumb} />
                <Text style={s.caption}>思い出の写真</Text>
              </View>
            )}
            <View style={[s.compareSide, s.pupStage]}>
              <Puppy traits={traits} stage={1} mood="happy" size={photo ? 150 : 200} uid="adj" />
              <Text style={s.caption}>子犬のころ</Text>
            </View>
          </View>
          <View style={s.guess}>
            <Text style={s.guessH}>{traits.breedGuess}</Text>
            <Text style={s.guessB}>{traits.charmPoint}</Text>
          </View>
          {note && <Text style={s.note}>{note}</Text>}

          <Text style={s.label}>毛色</Text>
          <ColorRow value={traits.coatBase} onChange={(v) => set("coatBase", v)} />
          <Text style={s.label}>2色目</Text>
          <ColorRow value={traits.coatAccent} onChange={(v) => set("coatAccent", v)} />
          {OPTIONS.map((o) => (
            <View key={o.key} style={{ gap: 8 }}>
              <Text style={s.label}>{o.label}</Text>
              <View style={s.wrap}>
                {o.items.map(([v, l]) => (
                  <Chip key={v} label={l} active={traits[o.key] === v} onPress={() => set(o.key, v as never)} />
                ))}
              </View>
            </View>
          ))}

          <Text style={s.label}>なまえ</Text>
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder="ちっち"
            placeholderTextColor="#C2AFA2"
            style={s.input}
            maxLength={12}
            returnKeyType="done"
            accessibilityLabel="なまえ"
          />
          <Button label="この子をむかえる" onPress={welcome} style={{ marginTop: 8 }} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function ColorRow({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const list = COAT_COLORS.includes(value.toUpperCase()) ? COAT_COLORS : [value, ...COAT_COLORS];
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
      {list.map((c) => (
        <Chip key={c} swatch={c} active={c.toUpperCase() === value.toUpperCase()} onPress={() => onChange(c)} />
      ))}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  center: { alignItems: "center", justifyContent: "center", padding: 24, gap: 8 },
  scroll: { padding: 20, paddingBottom: 48, gap: 14, maxWidth: 560, width: "100%", alignSelf: "center" },
  back: { minHeight: 44, justifyContent: "center", alignSelf: "flex-start" },
  backText: { fontSize: 16, color: C.sub, fontWeight: "700" },
  h1: { fontSize: 30, lineHeight: 36, fontWeight: "900", color: C.ink },
  h2: { fontSize: 18, fontWeight: "800", color: C.ink, textAlign: "center" },
  sub: { fontSize: 14, color: C.sub },
  body: { fontSize: 16, lineHeight: 25, color: C.ink },
  bigBtns: { flexDirection: "row", gap: 12 },
  bigBtn: { flex: 1, aspectRatio: 1, maxHeight: 180, borderRadius: 24, backgroundColor: "#fff", alignItems: "center", justifyContent: "center", gap: 8 },
  bigBtnIcon: { fontSize: 34, color: "#fff" },
  bigBtnText: { fontSize: 16, fontWeight: "800", color: C.ink },
  error: { color: C.accentDark, fontSize: 14, fontWeight: "700" },
  preset: { backgroundColor: "#fff", borderRadius: 18, padding: 8, alignItems: "center", width: 116 },
  presetText: { fontSize: 13, fontWeight: "700", color: C.ink },
  privacy: { fontSize: 13, color: C.sub, marginTop: 8 },
  thumbBig: { width: 180, height: 180, borderRadius: 24 },
  compare: { flexDirection: "row", gap: 12, alignItems: "stretch" },
  compareSide: { flex: 1, alignItems: "center", gap: 6 },
  pupStage: { backgroundColor: C.wall, borderRadius: 20, paddingTop: 8, paddingBottom: 8, justifyContent: "flex-end" },
  thumb: { width: "100%", aspectRatio: 1, borderRadius: 20 },
  caption: { fontSize: 13, fontWeight: "700", color: C.sub },
  guess: { backgroundColor: "#fff", borderRadius: 16, padding: 14 },
  guessH: { fontSize: 18, fontWeight: "900", color: C.ink },
  guessB: { fontSize: 15, color: C.sub, marginTop: 2 },
  note: { fontSize: 14, color: C.ink, backgroundColor: "#FFE1D6", borderRadius: 12, padding: 12, lineHeight: 21 },
  label: { fontSize: 15, fontWeight: "800", color: C.ink, marginTop: 4 },
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  input: { backgroundColor: "#fff", borderRadius: 14, borderWidth: 2, borderColor: C.line, fontSize: 18, paddingHorizontal: 16, minHeight: 52, color: C.ink },
});
