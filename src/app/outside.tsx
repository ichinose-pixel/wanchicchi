/**
 * おでかけ先の画面：3D の公園・ドッグラン・海辺で遊ぶ。
 * 犬は自分でにおいをかぎに行き、ときどきおみやげを見つける。帰ると、おさんぽをしたことになる。
 */
import * as Haptics from "expo-haptics";
import { Redirect, router, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { RailButton } from "../components/Hud";
import { UiIcon } from "../components/Icons";
import { CameraMode, Flash, Heart } from "../components/StageOverlays";
import { Button } from "../components/ui";
import { act, ageDays, type ActionId } from "../lib/game";
import { comeHome, FINDS_PER_OUTING, goOut, sniff } from "../lib/outing";
import { savePhoto } from "../lib/photos";
import { placeById, type PlaceId } from "../lib/places";
import { useSettings } from "../lib/settings";
import { usePet } from "../lib/store";
import { C, R, SHADOW, SHADOW_S, T } from "../lib/theme";
import type { BrainEvent, Command, Trick } from "../three/brain";
import { DogWorld, type Capture, type WorldCommand } from "../three/DogWorld";
import { modelFor } from "../three/models";
import { Safe3D } from "../three/Safe3D";

const native = Platform.OS !== "web";

export default function Outside() {
  const { place: placeParam } = useLocalSearchParams<{ place: PlaceId }>();
  const place = placeById(placeParam);
  const { ready, pet, setPet } = usePet();
  const { settings } = useSettings();
  const inset = useSafeAreaInsets();
  const [say, setSay] = useState("");
  const sayTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [blocked, setBlocked] = useState<string | null>(null);
  const [cmd, setCmd] = useState<WorldCommand | null>(null);
  const [hearts, setHearts] = useState<number[]>([]);
  const [found, setFound] = useState<{ label: string; text: string; isNew: boolean } | null>(null);
  const [camera, setCamera] = useState(false);
  const [flash, setFlash] = useState(0);
  const [lastShot, setLastShot] = useState<string | null>(null);
  const capture = useRef<Capture | null>(null);
  const onCapture = useCallback((c: Capture) => (capture.current = c), []);
  const petRef = useRef(pet);
  petRef.current = pet;

  const speak = useCallback((text: string, ms = 2600) => {
    setSay(text);
    clearTimeout(sayTimer.current);
    sayTimer.current = setTimeout(() => setSay(""), ms);
  }, []);

  // 着いたら出かけたことにする（別の場所に出かけたままなら、いったん帰ってから）
  const started = useRef(false);
  useEffect(() => {
    if (!ready || !pet || !place || started.current) return;
    started.current = true;
    if (pet.outing?.place === place.id) return;
    const base = pet.outing ? comeHome(pet).pet : pet;
    const r = goOut(base, place.id);
    if (!r.ok) {
      setBlocked(r.say);
      return;
    }
    setPet(r.pet);
    speak(r.say, 3000);
  }, [ready, pet, place, setPet, speak]);

  const onEvent = useCallback(
    (e: BrainEvent) => {
      if (e !== "sniffFind") return;
      const p = petRef.current;
      if (!p?.outing || p.outing.finds >= FINDS_PER_OUTING) {
        if (p?.outing) speak("くんくん…", 1500);
        return;
      }
      const r = sniff(p);
      if (!r.ok || !r.souvenir) return;
      setPet(r.pet);
      setFound({ label: r.souvenir.label, text: r.souvenir.text, isNew: !!r.isNew });
      speak(r.say, 2600);
      if (native && settings.haptics) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    },
    [setPet, speak, settings.haptics],
  );

  if (!ready) return null;
  if (!pet) return <Redirect href="/" />;
  if (!place) return <Redirect href="/outing" />;
  const model = modelFor(pet.dogId, pet.stage);
  const finds = pet.outing?.finds ?? 0;

  const send = (c: Command) => setCmd((w) => ({ n: (w?.n ?? 0) + 1, c }));
  const run = (id: ActionId) => {
    const r = act(pet, id);
    setPet(r.pet);
    speak(r.say);
    if (!r.ok) return;
    if (id === "play") send({ type: "play", ball: { x: (Math.random() * 2 - 1) * 1.2, z: -0.4 - Math.random() * 0.6 } });
    else send({ type: id as "pet" | "treat" });
    if (id === "pet" || id === "play") setHearts((h) => [...h, Date.now()]);
    if (native && settings.haptics) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
  };
  const home = () => {
    const p = petRef.current;
    if (p?.outing) setPet(comeHome(p).pet);
    // おでかけの一覧も閉じて、おうちだけにする
    if (router.canDismiss()) router.dismissAll();
    router.replace("/home");
  };
  const shoot = async () => {
    const uri = await capture.current?.();
    if (!uri) return speak("うまく撮れなかったみたい…");
    setFlash(Date.now());
    setLastShot(uri);
    await savePhoto(uri).catch(() => {});
    speak("パシャ！アルバムに入れたよ");
  };

  if (blocked) {
    return (
      <View style={[s.root, s.center, { paddingTop: inset.top }]}>
        <Text style={s.blockedH}>{place.label}には、まだ行けません</Text>
        <Text style={s.blockedB}>{blocked}</Text>
        <Button label="もどる" onPress={() => (router.canGoBack() ? router.back() : router.replace("/outing"))} style={{ alignSelf: "stretch" }} />
      </View>
    );
  }

  return (
    <View style={s.root}>
      {model ? (
        <Safe3D onError={() => setBlocked("3Dを表示できませんでした")}>
          <DogWorld
            model={model}
            place={place.id}
            ageDays={ageDays(pet)}
            stage={pet.stage}
            personality={pet.personality}
            known={(Object.keys(pet.tricks) as Trick[]).filter((k) => (pet.tricks[k as keyof typeof pet.tricks] ?? 0) >= 4)}
            mood="happy"
            cmd={cmd}
            onPet={() => run("pet")}
            outfit={pet.outfit}
            onCapture={onCapture}
            onEvent={onEvent}
          />
        </Safe3D>
      ) : (
        <View style={[s.center, { flex: 1 }]}>
          <Text style={s.blockedB}>この子はまだ3Dで連れて行けません</Text>
        </View>
      )}
      {say ? (
        <View style={s.bubble} pointerEvents="none">
          <Text style={s.bubbleText}>{say}</Text>
          <View style={s.bubbleTail} />
        </View>
      ) : null}
      <View style={s.hearts} pointerEvents="none">
        {hearts.map((h) => (
          <Heart key={h} onDone={() => setHearts((l) => l.filter((x) => x !== h))} />
        ))}
      </View>
      {flash ? <Flash key={flash} /> : null}

      {!camera ? (
        <>
          <View style={[s.top, { paddingTop: inset.top + 8 }]} pointerEvents="box-none">
            <View style={s.placeCard}>
              <Text style={s.placeLabel}>{place.label}</Text>
              <View style={s.findRow} accessibilityLabel={`おみやげ ${finds}/${FINDS_PER_OUTING}`}>
                {Array.from({ length: FINDS_PER_OUTING }, (_, i) => (
                  <View key={i} style={[s.findDot, i < finds && s.findOn]} />
                ))}
                <Text style={s.findText}>おみやげ {finds}/{FINDS_PER_OUTING}</Text>
              </View>
            </View>
            <Pressable onPress={home} style={({ pressed }) => [s.homeBtn, pressed && { transform: [{ scale: 0.95 }] }]} accessibilityRole="button" accessibilityLabel="おうちに帰る">
              <UiIcon id="home" size={22} active />
              <Text style={s.homeText}>帰る</Text>
            </Pressable>
          </View>
          <View style={[s.rail, { top: inset.top + 92 }]} pointerEvents="box-none">
            <RailButton icon="camera" label="カメラ" onPress={() => setCamera(true)} />
            <RailButton icon="play" label="ボール" onPress={() => run("play")} />
          </View>
          <Text style={[s.hint, { bottom: inset.bottom + 14 }]} pointerEvents="none">
            床をタップで呼ぶ・{pet.name}をタップでなでる。においをかいでいると、何か見つけるかも
          </Text>
        </>
      ) : (
        <CameraMode
          top={inset.top}
          onShoot={shoot}
          onClose={() => setCamera(false)}
          onAlbum={() => {
            setCamera(false);
            router.push("/album");
          }}
          last={lastShot}
        />
      )}

      {found ? (
        <View style={[s.toast, { bottom: inset.bottom + 48 }]}>
          <Text style={s.toastKicker}>{found.isNew ? "はじめて見つけた！" : "おみやげ"}</Text>
          <Text style={s.toastH}>{found.label}</Text>
          <Text style={s.toastB}>{found.text}</Text>
          <Pressable onPress={() => setFound(null)} style={s.toastBtn} accessibilityRole="button">
            <Text style={s.toastBtnText}>いいね！</Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.sky },
  center: { alignItems: "center", justifyContent: "center", padding: 24, gap: 14, backgroundColor: C.bg },
  blockedH: { fontSize: T.h2, fontWeight: "900", color: C.ink, textAlign: "center" },
  blockedB: { fontSize: T.body, color: C.sub, textAlign: "center", lineHeight: 23 },
  top: { position: "absolute", left: 0, right: 0, top: 0, flexDirection: "row", alignItems: "flex-start", gap: 10, paddingHorizontal: 14 },
  placeCard: { flex: 1, maxWidth: 280, backgroundColor: "rgba(255,255,255,0.94)", borderRadius: R.l, paddingHorizontal: 16, paddingVertical: 10, gap: 6, ...SHADOW_S },
  placeLabel: { fontSize: T.h3 + 1, fontWeight: "900", color: C.ink },
  findRow: { flexDirection: "row", alignItems: "center", gap: 5 },
  findDot: { width: 12, height: 12, borderRadius: 6, backgroundColor: "#EFE2D2" },
  findOn: { backgroundColor: C.gold },
  findText: { fontSize: T.tiny + 1, fontWeight: "800", color: C.sub, marginLeft: 4 },
  homeBtn: { flexDirection: "row", alignItems: "center", gap: 6, height: 44, paddingHorizontal: 14, borderRadius: 22, backgroundColor: "#fff", ...SHADOW_S },
  homeText: { fontSize: T.small, fontWeight: "900", color: C.ink },
  rail: { position: "absolute", right: 8, gap: 10 },
  hint: { position: "absolute", left: 16, right: 16, textAlign: "center", fontSize: T.tiny + 1, fontWeight: "800", color: "#fff", textShadowColor: "rgba(59,42,32,0.6)", textShadowRadius: 4 },
  bubble: { position: "absolute", top: "34%", alignSelf: "center", maxWidth: "62%", backgroundColor: "#fff", borderRadius: 18, paddingHorizontal: 14, paddingVertical: 10, zIndex: 2, ...SHADOW_S },
  bubbleText: { fontSize: T.body + 1, fontWeight: "800", color: C.ink, textAlign: "center" },
  bubbleTail: { position: "absolute", bottom: -7, alignSelf: "center", width: 14, height: 14, backgroundColor: "#fff", transform: [{ rotate: "45deg" }] },
  hearts: { position: "absolute", left: 0, right: 0, top: "45%", alignItems: "center" },
  toast: { position: "absolute", left: 16, right: 16, backgroundColor: "#fff", borderRadius: R.l, padding: 16, gap: 4, alignItems: "center", ...SHADOW },
  toastKicker: { fontSize: T.small - 1, fontWeight: "900", color: C.accent, letterSpacing: 1 },
  toastH: { fontSize: T.h2, fontWeight: "900", color: C.ink },
  toastB: { fontSize: T.small + 1, color: C.ink, textAlign: "center", lineHeight: 21 },
  toastBtn: { marginTop: 6, backgroundColor: C.accent, borderRadius: 999, paddingHorizontal: 28, minHeight: 44, justifyContent: "center" },
  toastBtnText: { color: "#fff", fontWeight: "900", fontSize: T.body },
});
