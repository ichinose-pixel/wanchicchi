import * as ImagePicker from "expo-image-picker";
import { router } from "expo-router";
import { useMemo, useState } from "react";
import { ActivityIndicator, Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { BackButton, Button, Chip } from "../components/ui";
import { APP_CONFIG } from "../lib/config";
import { analyzeDog, hasServer, prepareImage, type Prepared } from "../lib/analyze";
import { breedById, type BreedId } from "../lib/breeds";
import { DEFAULT_TRAITS } from "../lib/defaults";
import { createPet } from "../lib/game";
import { canGenerate, failText, requestModel } from "../lib/generate";
import { baseBreedFor, petCoat } from "../lib/look";
import { usePet } from "../lib/store";
import { C, HAIR, R, T } from "../lib/theme";
import type { DogTraits } from "../lib/types";
import { DogWorld } from "../three/DogWorld";
import { modelFor } from "../three/models";
import { Safe3D } from "../three/Safe3D";

/** 毛色の候補（写真の読み取りを直すとき用） */
const COLORS: [string, string][] = [
  ["#C8742E", "赤"],
  ["#E2B77A", "クリーム"],
  ["#F4F1EC", "白"],
  ["#8A8580", "グレー"],
  ["#5A3A26", "チョコ"],
  ["#1E1A1A", "黒"],
  ["#B8743A", "タン"],
  ["#D9A066", "アプリコット"],
];
const PATTERNS: [DogTraits["pattern"], string][] = [
  ["solid", "単色"],
  ["chest", "胸が白い"],
  ["mask", "顔に模様"],
  ["saddle", "背中が濃い"],
  ["tricolor", "3色"],
];
const BASES: BreedId[] = ["shiba", "poodle", "dachshund"];

type Step = "intro" | "reading" | "edit";

/**
 * 写真から子犬をむかえる。
 * 段階1：写真の毛色を読み取って、近い犬種のモデルを塗り替える（無料・すぐ）。
 * 段階2：希望すれば、専用の3Dモデルをサーバーで作る（できたら差し替わる）。
 * サーバーのURLが設定されていないときは、写真を端末の外へ出さず、毛色を手で選ぶ。
 */
export default function PhotoCreate() {
  const { setPet } = usePet();
  const [step, setStep] = useState<Step>("intro");
  const [agree, setAgree] = useState(false);
  const [img, setImg] = useState<Prepared | null>(null);
  const [traits, setTraits] = useState<DogTraits>(DEFAULT_TRAITS);
  const [base, setBase] = useState<BreedId>("shiba");
  const [note, setNote] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [want3d, setWant3d] = useState(canGenerate);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const pick = async () => {
    setErr(null);
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], allowsEditing: true, aspect: [1, 1], quality: 0.8 });
    if (res.canceled || !res.assets?.[0]) return;
    setStep("reading");
    try {
      const prepared = await prepareImage(res.assets[0].uri);
      setImg(prepared);
      const r = await analyzeDog(prepared);
      if (r.problem) {
        setErr(r.problem);
        setStep("intro");
        return;
      }
      if (!r.traits.isDog) {
        setErr("犬が写っている写真をえらんでください（1ぴきだけ、全身か顔がはっきり写っているもの）。");
        setStep("intro");
        return;
      }
      setTraits(r.traits);
      setBase(baseBreedFor(r.traits));
      setNote(r.note ?? null);
      setStep("edit");
    } catch (e) {
      setErr(failText(e));
      setStep("intro");
    }
  };

  const set = (patch: Partial<DogTraits>) => setTraits((t) => ({ ...t, ...patch }));
  const model = modelFor(base, 0);
  const coat = useMemo(() => (img && model ? petCoat({ photo: img.dataUri, traits }, model) : null), [img, model, traits]);

  const welcome = async () => {
    if (!img || busy) return;
    setBusy(true);
    setErr(null);
    const n = name.trim() || "ちっち";
    let pet = createPet(n, traits, img.dataUri, base);
    if (want3d && canGenerate) {
      try {
        pet = { ...pet, custom: await requestModel(img, base) };
      } catch (e) {
        // 専用モデルを頼めなくても、塗り替えた子でむかえられる
        pet = { ...pet, diary: [{ at: Date.now(), text: `専用の3Dモデルは頼めませんでした（${failText(e)}）` }, ...pet.diary] };
      }
    }
    setPet(pet);
    router.replace("/home");
  };

  if (step === "intro" || step === "reading") {
    return (
      <SafeAreaView style={s.root}>
        <ScrollView contentContainerStyle={s.scroll}>
          <BackButton label="" onPress={() => (router.canGoBack() ? router.back() : router.replace("/create"))} />
          <Text style={s.step}>写真から</Text>
          <Text style={s.h1}>うちの子の写真で、子犬をむかえる</Text>
          <Text style={s.body}>写真の毛色を読み取って、3Dの子犬をその色にします。</Text>
          <View style={s.box}>
            <Text style={s.boxH}>写真のあつかい</Text>
            {hasServer ? (
              <>
                <Text style={s.boxT}>・えらんだ写真1枚を小さくして、運営者のサーバーへ送ります。毛色や耳の形などを読み取るため、AIの画像解析サービス（{APP_CONFIG.photoVendors.analyze}）で処理します。</Text>
                {canGenerate ? <Text style={s.boxT}>・「専用の3Dモデルもつくる」をえらんだときは、3Dモデルを作るために、写真を3Dモデル作成サービス（{APP_CONFIG.photoVendors.model3d || "委託先の事業者"}）でも処理します。委託先は国外の事業者のことがあります。</Text> : null}
                <Text style={s.boxT}>・送った写真は、読み取りや3Dモデル作りが終わったら消します（最長7日）。運営者が写真をAIの学習に使うことはありません。</Text>
                <Text style={s.boxT}>・人の顔や住所などが写らない写真をえらんでください。</Text>
              </>
            ) : (
              <Text style={s.boxT}>・写真はこのスマホの中だけで使い、外へは送りません。毛色はあとで手でえらべます。</Text>
            )}
          </View>
          {hasServer ? (
            <Pressable testID="photo-agree" onPress={() => setAgree((v) => !v)} style={s.agree} accessibilityRole="checkbox" accessibilityState={{ checked: agree }}>
              <View style={[s.check, agree && s.checkOn]}>{agree ? <Text style={s.checkMark}>✓</Text> : null}</View>
              <Text style={s.agreeT}>上のとおり写真を送ることに同意します</Text>
            </Pressable>
          ) : null}
          {err ? <Text style={s.err}>{err}</Text> : null}
          {step === "reading" ? (
            <View style={s.reading}>
              <ActivityIndicator color={C.accent} />
              <Text style={s.body}>写真を読み取っています…</Text>
            </View>
          ) : (
            <Button testID="photo-pick" label="写真をえらぶ" onPress={pick} disabled={hasServer && !agree} style={{ marginTop: 12 }} />
          )}
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={s.root}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled">
          <BackButton label="" onPress={() => setStep("intro")} />
          <Text style={s.step}>写真から</Text>
          <View style={s.previewRow}>
            {img ? <Image source={{ uri: img.dataUri }} style={s.photo} /> : null}
            <View style={s.preview} testID="photo-preview">
              {model ? (
                <Safe3D onError={() => {}}>
                  <DogWorld model={model} stage={0} ageDays={1} mood="happy" cmd={null} onPet={() => {}} coat={coat} />
                </Safe3D>
              ) : null}
            </View>
          </View>
          {note ? <Text style={s.note}>{note}</Text> : null}
          <Text style={s.label}>もとにする子</Text>
          <View style={s.chips}>
            {BASES.map((b) => (
              <Chip key={b} label={breedById(b)?.label ?? b} active={base === b} onPress={() => setBase(b)} />
            ))}
          </View>
          <Text style={s.label}>地の色</Text>
          <View style={s.chips}>
            {COLORS.map(([hex, label]) => (
              <Chip key={hex} swatch={hex} label={label} active={traits.coatBase.toLowerCase() === hex.toLowerCase()} onPress={() => set({ coatBase: hex })} />
            ))}
          </View>
          <Text style={s.label}>模様の色</Text>
          <View style={s.chips}>
            {COLORS.map(([hex, label]) => (
              <Chip key={hex} swatch={hex} label={label} active={traits.coatAccent.toLowerCase() === hex.toLowerCase()} onPress={() => set({ coatAccent: hex, coatThird: hex })} />
            ))}
          </View>
          <Text style={s.label}>模様</Text>
          <View style={s.chips}>
            {PATTERNS.map(([p, label]) => (
              <Chip key={p} label={label} active={traits.pattern === p} onPress={() => set({ pattern: p })} />
            ))}
          </View>
          {canGenerate ? (
            <View style={s.gen}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={s.genH}>専用の3Dモデルもつくる（試験中）</Text>
                <Text style={s.note}>形も写真に近い子を、サーバーで数分かけて作ります。できたらお知らせして、この子と入れかわります。{APP_CONFIG.paidGeneration ? "" : "いまは試験中のため無料です。"}</Text>
              </View>
              <Switch testID="photo-3d" value={want3d} onValueChange={setWant3d} />
            </View>
          ) : null}
          <Text style={s.label}>なまえ</Text>
          <TextInput testID="photo-name" value={name} onChangeText={setName} placeholder="ちっち" placeholderTextColor="#C2AFA2" style={s.input} maxLength={12} returnKeyType="done" accessibilityLabel="なまえ" />
          {err ? <Text style={s.err}>{err}</Text> : null}
          <Button testID="photo-welcome" label={busy ? "準備しています…" : "この子をむかえる"} onPress={welcome} disabled={busy} style={{ marginTop: 10 }} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  scroll: { paddingHorizontal: 24, paddingTop: 8, paddingBottom: 48, gap: 8, maxWidth: 560, width: "100%", alignSelf: "center" },
  step: { fontSize: 12, fontWeight: "800", color: C.sub, letterSpacing: 2, marginTop: 4 },
  h1: { fontSize: 26, lineHeight: 34, fontWeight: "900", color: C.ink },
  body: { fontSize: T.body, lineHeight: 24, color: C.ink },
  box: { marginTop: 10, padding: 14, borderRadius: R.m, backgroundColor: C.card, gap: 6 },
  boxH: { fontSize: T.small, fontWeight: "900", color: C.ink },
  boxT: { fontSize: T.small, lineHeight: 20, color: C.ink },
  agree: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 44, marginTop: 6 },
  check: { width: 24, height: 24, borderRadius: 6, borderWidth: 2, borderColor: C.sub, alignItems: "center", justifyContent: "center" },
  checkOn: { backgroundColor: C.accent, borderColor: C.accent },
  checkMark: { color: "#fff", fontWeight: "900" },
  agreeT: { flex: 1, fontSize: T.body, color: C.ink, fontWeight: "700" },
  err: { fontSize: T.small, lineHeight: 20, color: C.accentDark, fontWeight: "700" },
  reading: { flexDirection: "row", gap: 10, alignItems: "center", marginTop: 16 },
  previewRow: { flexDirection: "row", gap: 10, marginTop: 6 },
  photo: { width: 96, height: 96, borderRadius: R.m },
  preview: { flex: 1, aspectRatio: 1, borderRadius: R.m, overflow: "hidden", backgroundColor: C.wall },
  note: { fontSize: T.small, lineHeight: 19, color: C.sub },
  label: { fontSize: 12, fontWeight: "900", color: C.sub, letterSpacing: 2, marginTop: 14 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  gen: { flexDirection: "row", alignItems: "center", gap: 12, marginTop: 14, paddingVertical: 12, borderTopWidth: StyleSheet.hairlineWidth, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: HAIR },
  genH: { fontSize: T.body, fontWeight: "900", color: C.ink },
  input: { borderBottomWidth: 2, borderBottomColor: C.ink, fontSize: 22, fontWeight: "800", paddingHorizontal: 2, minHeight: 52, color: C.ink },
});
