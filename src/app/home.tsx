import * as Haptics from "expo-haptics";
import { Redirect, router } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { Animated, Easing, Image, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ActionIcon } from "../components/Icons";
import { PhotoStage } from "../components/PhotoStage";
import { Puppy } from "../components/Puppy";
import { Button, StatBar } from "../components/ui";
import { act, ageDays, clearCelebration, idleLine, markSeen, moodOf, nowFor, STAGES, treatsLeft, type ActionId } from "../lib/game";
import { dayNumber, milestoneById } from "../lib/milestones";
import { requestPermission } from "../lib/notify";
import { useSettings } from "../lib/settings";
import { usePet } from "../lib/store";
import { C } from "../lib/theme";
import { hasPhotos, pickShot, sceneForMood, type Scene } from "../media/catalog";
import type { Command } from "../three/brain";
import { DogWorld, type WorldCommand } from "../three/DogWorld";
import { modelFor } from "../three/models";
import { Safe3D } from "../three/Safe3D";
import type { Capture } from "../three/DogWorld";
import { OutfitSheet, TrickSheet } from "../components/Sheets";
import { practice, TRICKS, type TrickId } from "../lib/tricks";
import { savePhoto } from "../lib/photos";

/** お世話のあと数秒だけ見せる場面 */
const ACTION_SCENE: Record<ActionId, Scene> = { feed: "eat", treat: "happy", play: "play", walk: "walk", bath: "bath", sleep: "sleep", pet: "pet" };

const ACTIONS: { id: ActionId; label: string }[] = [
  { id: "feed", label: "ごはん" },
  { id: "treat", label: "おやつ" },
  { id: "play", label: "あそぶ" },
  { id: "walk", label: "おさんぽ" },
  { id: "bath", label: "おふろ" },
  { id: "sleep", label: "ねんね" },
];

const native = Platform.OS !== "web";

export default function Home() {
  const { ready, pet, setPet } = usePet();
  const { settings, update } = useSettings();
  const [say, setSay] = useState<string>("");
  const [hearts, setHearts] = useState<number[]>([]);
  const jump = useRef(new Animated.Value(0)).current;
  const breathe = useRef(new Animated.Value(0)).current;
  const sayTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [actionScene, setActionScene] = useState<Scene | null>(null);
  const sceneTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const [view3d, setView3d] = useState(true);
  const [failed3d, setFailed3d] = useState<string | null>(null);
  const fail3d = (e: unknown) => setFailed3d(e instanceof Error ? e.message : String(e));
  const [worldCmd, setWorldCmd] = useState<WorldCommand | null>(null);
  const [sheet, setSheet] = useState<"trick" | "outfit" | null>(null);
  const capture = useRef<Capture | null>(null);
  const onCapture = useCallback((c: Capture) => (capture.current = c), []);
  const [flash, setFlash] = useState(0);

  const mood = pet ? moodOf(pet) : "normal";
  const petRef = useRef(pet);
  petRef.current = pet;

  const photo = !!pet && hasPhotos(pet.dogId);
  const model = pet ? modelFor(pet.dogId) : null;
  const show3d = !!model && view3d && !failed3d;
  const shot = pet && photo && !show3d ? pickShot(pet.dogId!, pet.stage, actionScene ?? sceneForMood(mood)) : null;

  // 見た写真をアルバムに入れる
  useEffect(() => {
    if (shot && pet && !pet.seen.includes(shot.key)) setPet((p) => markSeen(p, shot.key));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shot?.key]);

  // 呼吸のようなゆらぎ
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(breathe, { toValue: 1, duration: 1400, easing: Easing.inOut(Easing.sin), useNativeDriver: native }),
        Animated.timing(breathe, { toValue: 0, duration: 1400, easing: Easing.inOut(Easing.sin), useNativeDriver: native }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [breathe]);

  // ときどき話しかけてくる
  useEffect(() => {
    if (!pet) return;
    speak(idleLine(pet, mood), 4000);
    const id = setInterval(() => {
      const p = petRef.current;
      if (p) speak(idleLine(p, moodOf(p)), 4000);
    }, 15000);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mood, !!pet]);

  if (!ready) return null;
  if (!pet) return <Redirect href="/" />;

  function speak(text: string, ms = 2600) {
    setSay(text);
    clearTimeout(sayTimer.current);
    sayTimer.current = setTimeout(() => setSay(""), ms);
  }

  const hop = (big = false) => {
    jump.setValue(0);
    Animated.sequence([
      Animated.timing(jump, { toValue: big ? -34 : -16, duration: 160, easing: Easing.out(Easing.quad), useNativeDriver: native }),
      Animated.spring(jump, { toValue: 0, friction: 4, useNativeDriver: native }),
    ]).start();
  };

  const send = (c: Command) => setWorldCmd((w) => ({ n: (w?.n ?? 0) + 1, c }));

  const run = (id: ActionId) => {
    const r = act(pet, id);
    setPet(r.pet);
    speak(r.say);
    if (r.ok && show3d) {
      if (id === "play") send({ type: "play", ball: { x: (Math.random() * 2 - 1) * 1.2, z: -0.4 - Math.random() * 0.6 } });
      else if (id === "sleep") send({ type: r.pet.sleeping ? "sleep" : "wake" });
      else send({ type: id });
    }
    if (r.ok) {
      hop(id === "play" || id === "walk");
      if (id !== "sleep") {
        setActionScene(ACTION_SCENE[id]);
        clearTimeout(sceneTimer.current);
        sceneTimer.current = setTimeout(() => setActionScene(null), id === "pet" ? 3000 : 5000);
      }
      if (id === "pet" || id === "play" || id === "walk") setHearts((h) => [...h, Date.now()]);
      if (native && settings.haptics) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    } else if (native && settings.haptics) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
    }
  };

  const tryTrick = (id: TrickId) => {
    setSheet(null);
    const r = practice(pet, id);
    setPet(r.pet);
    speak(`${TRICKS.find((t) => t.id === id)!.call}　${r.say}`, 3200);
    if (show3d) send({ type: "trick", trick: r.did });
    if (r.ok) {
      hop();
      setHearts((h) => [...h, Date.now()]);
    }
    if (native && settings.haptics) Haptics.impactAsync(r.ok ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Light).catch(() => {});
  };

  const shoot = async () => {
    const uri = await capture.current?.();
    if (!uri) {
      speak("うまく撮れなかったみたい…");
      return;
    }
    setFlash(Date.now());
    await savePhoto(uri).catch(() => {});
    speak("パシャ！アルバムに入れたよ");
    if (native && settings.haptics) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
  };

  const days = ageDays(pet);
  const together = dayNumber(pet, nowFor(pet));
  const treats = treatsLeft(pet);
  const celebrating = pet.celebrate.length ? milestoneById(pet.celebrate[0]) : undefined;
  const totalCare = pet.counts.feed + pet.counts.play + pet.counts.walk + pet.counts.bath + pet.counts.pet;
  const askNotify = !settings.notifyAsked && totalCare >= 3 && Platform.OS !== "web";
  const happyShot = celebrating && photo ? pickShot(pet.dogId!, pet.stage, "happy") : null;

  const answerNotify = async (yes: boolean) => {
    const granted = yes ? await requestPermission().catch(() => false) : false;
    update({ notifyAsked: true, notify: granted });
  };
  const scaleY = breathe.interpolate({ inputRange: [0, 1], outputRange: [1, 1.025] });

  return (
    <SafeAreaView style={s.root} edges={["top", "left", "right"]}>
      <ScrollView contentContainerStyle={s.scroll}>
        <View style={s.header}>
          <View style={{ flex: 1 }}>
            <Text style={s.name}>{pet.name}</Text>
            <Text style={s.meta}>
              {STAGES[pet.stage].label}・うちに来て{together}日目{pet.growthPaused ? "・成長おやすみ中" : ""}
            </Text>
          </View>
          <Pressable style={s.album} onPress={() => router.push("/album")} accessibilityRole="button" accessibilityLabel="思い出アルバム">
            <ActionIcon id="album" size={30} />
          </Pressable>
          <Pressable style={s.album} onPress={() => router.push("/settings")} accessibilityRole="button" accessibilityLabel="せってい">
            <ActionIcon id="settings" size={28} />
          </Pressable>
        </View>

        {show3d && model ? (
          <View style={s.stage3d}>
            <Safe3D onError={fail3d}>
              <DogWorld model={model} ageDays={ageDays(pet)} mood={mood} cmd={worldCmd} onPet={() => run("pet")} onError={fail3d} outfit={pet.outfit} onCapture={onCapture} />
            </Safe3D>
            {say ? (
              <View style={s.bubble} pointerEvents="none">
                <Text style={s.bubbleText}>{say}</Text>
                <View style={s.bubbleTail} />
              </View>
            ) : null}
            <View style={s.photoHearts} pointerEvents="none">
              {hearts.map((h) => (
                <Heart key={h} onDone={() => setHearts((list) => list.filter((x) => x !== h))} />
              ))}
            </View>
            <Text style={[s.hint, s.photoHint]} pointerEvents="none">
              {pet.name}をタップでなでる・床をタップで呼ぶ
            </Text>
            {photo ? <ViewToggle is3d onPress={() => setView3d(false)} /> : null}
            <Pressable onPress={shoot} style={s.shutter} accessibilityRole="button" accessibilityLabel="写真を撮る" hitSlop={8}>
              <View style={s.shutterIn} />
            </Pressable>
            {flash ? <Flash key={flash} /> : null}
          </View>
        ) : shot ? (
          <Pressable onPress={() => run("pet")} accessibilityRole="button" accessibilityLabel={`${pet.name}をなでる`}>
            <Animated.View style={{ transform: [{ translateY: Animated.multiply(jump, 0.25) }] }}>
              <PhotoStage shot={shot}>
                {say ? (
                  <View style={s.bubble}>
                    <Text style={s.bubbleText}>{say}</Text>
                    <View style={s.bubbleTail} />
                  </View>
                ) : null}
                <View style={s.photoHearts} pointerEvents="none">
                  {hearts.map((h) => (
                    <Heart key={h} onDone={() => setHearts((list) => list.filter((x) => x !== h))} />
                  ))}
                </View>
                <Text style={[s.hint, s.photoHint]}>タップでなでる</Text>
                {model ? (
                  <ViewToggle
                    is3d={false}
                    onPress={() => {
                      setFailed3d(null);
                      setView3d(true);
                    }}
                  />
                ) : null}
                {failed3d ? (
                  <Text style={s.failNote} numberOfLines={2}>
                    3Dを表示できませんでした（{failed3d.slice(0, 80)}）
                  </Text>
                ) : null}
              </PhotoStage>
            </Animated.View>
          </Pressable>
        ) : (
          <View style={[s.room, mood === "sleeping" || mood === "sleepy" ? s.night : null]}>
            <View style={[s.window, mood === "sleeping" || mood === "sleepy" ? { backgroundColor: "#4A5A92" } : null]}>
              <View style={s.windowBar} />
              <View style={[s.windowBar, { transform: [{ rotate: "90deg" }] }]} />
            </View>
            <View style={s.floor} />
            <View style={s.rug} />
            {say ? (
              <View style={s.bubble}>
                <Text style={s.bubbleText}>{say}</Text>
                <View style={s.bubbleTail} />
              </View>
            ) : null}
            <Pressable onPress={() => run("pet")} accessibilityRole="button" accessibilityLabel={`${pet.name}をなでる`} style={s.pupWrap}>
              <Animated.View style={{ transform: [{ translateY: jump }, { scaleY }] }}>
                <Puppy traits={pet.traits} stage={pet.stage} mood={mood} size={230} uid="home" />
              </Animated.View>
              {hearts.map((h) => (
                <Heart key={h} onDone={() => setHearts((list) => list.filter((x) => x !== h))} />
              ))}
            </Pressable>
            <Text style={s.hint}>タップでなでる</Text>
          </View>
        )}

        {!settings.tutorialDone ? (
          <View style={s.tip}>
            <Text style={s.tipH}>{pet.name}との暮らしかた</Text>
            <Text style={s.tipB}>・{model ? "犬をタップするとなでられます。床をタップすると、そこへ来てくれます" : "写真をタップすると、なでてあげられます"}</Text>
            <Text style={s.tipB}>・おなかやごきげんが減ってきたら、お世話してあげてね</Text>
            <Text style={s.tipB}>・本当の時間といっしょに、少しずつ大きくなります</Text>
            <Text style={s.tipB}>・放っておいても、いなくなったりはしません。さみしがるだけです</Text>
            <Button label="わかった" kind="ghost" onPress={() => update({ tutorialDone: true })} style={{ marginTop: 6 }} />
          </View>
        ) : askNotify ? (
          <View style={s.tip}>
            <Text style={s.tipH}>{pet.name}がおなかをすかせたら、お知らせしますか？</Text>
            <Text style={s.tipB}>夜（21時〜8時）は鳴らしません。せっていからいつでも変えられます。</Text>
            <View style={{ flexDirection: "row", gap: 10, marginTop: 6 }}>
              <Button label="あとで" kind="ghost" style={{ flex: 1 }} onPress={() => answerNotify(false)} />
              <Button label="お知らせする" style={{ flex: 1 }} onPress={() => answerNotify(true)} />
            </View>
          </View>
        ) : null}

        <View style={s.stats}>
          <StatBar label="おなか" value={pet.stats.hunger} color={C.hunger} />
          <StatBar label="ごきげん" value={pet.stats.happy} color={C.happy} />
          <StatBar label="きれい" value={pet.stats.clean} color={C.clean} />
          <StatBar label="げんき" value={pet.stats.energy} color={C.energy} />
        </View>

        <View style={s.actions}>
          {ACTIONS.map((a) => (
            <Pressable key={a.id} onPress={() => run(a.id)} style={({ pressed }) => [s.action, pressed && { transform: [{ scale: 0.94 }] }]} accessibilityRole="button" accessibilityLabel={a.id === "treat" ? `おやつ（きょう のこり${treats}）` : a.label}>
              <ActionIcon id={a.id} />
              <Text style={s.actionText}>{a.id === "treat" ? `${a.label} ${treats}/3` : a.label}</Text>
            </Pressable>
          ))}
        </View>
        <View style={s.subRow}>
          <Pressable onPress={() => setSheet("trick")} style={s.sub} accessibilityRole="button">
            <Text style={s.subText}>しつけ・芸</Text>
          </Pressable>
          <Pressable onPress={() => setSheet("outfit")} style={s.sub} accessibilityRole="button">
            <Text style={s.subText}>きせかえ</Text>
          </Pressable>
        </View>
        <Text style={s.bond}>
          なかよし度 {pet.bond}・年齢 {days.toFixed(1)}日
        </Text>
      </ScrollView>

      <TrickSheet pet={pet} days={days} visible={sheet === "trick" && !celebrating} onClose={() => setSheet(null)} onTry={tryTrick} />
      <OutfitSheet pet={pet} visible={sheet === "outfit" && !celebrating} onClose={() => setSheet(null)} onPick={(kind, id) => setPet((p) => ({ ...p, outfit: { ...p.outfit, [kind]: id } }))} />

      <Modal visible={!!celebrating} transparent animationType="fade" onRequestClose={() => celebrating && setPet((p) => clearCelebration(p, celebrating.id))}>
        <View style={s.modalBack}>
          {celebrating ? (
            <View style={s.modal} accessibilityViewIsModal>
              <Text style={s.modalKicker}>できたこと</Text>
              <Text style={s.modalH}>{celebrating.title}</Text>
              {happyShot ? (
                <View style={s.modalPhoto}>
                  <Image source={happyShot.source} style={s.modalImg} resizeMode="cover" />
                </View>
              ) : (
                <Puppy traits={pet.traits} stage={pet.stage} mood="happy" size={170} uid="cele" />
              )}
              <Text style={s.modalB}>{celebrating.text(pet.name)}</Text>
              <Button label="やったね！" style={{ alignSelf: "stretch" }} onPress={() => setPet((p) => clearCelebration(p, celebrating.id))} />
            </View>
          ) : null}
        </View>
      </Modal>
    </SafeAreaView>
  );
}

/** 3D と写真の切り替え */
function ViewToggle({ is3d, onPress }: { is3d: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={s.toggle} accessibilityRole="button" accessibilityLabel={is3d ? "写真で見る" : "3Dで見る"} hitSlop={8}>
      <Text style={s.toggleText}>{is3d ? "しゃしん" : "3D"}</Text>
    </Pressable>
  );
}

/** シャッターの白い光 */
function Flash() {
  const v = useRef(new Animated.Value(0.85)).current;
  useEffect(() => {
    Animated.timing(v, { toValue: 0, duration: 450, useNativeDriver: native }).start();
  }, [v]);
  return <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: "#fff", opacity: v }]} />;
}

function Heart({ onDone }: { onDone: () => void }) {
  const v = useRef(new Animated.Value(0)).current;
  const dx = useRef((Math.random() - 0.5) * 120).current;
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    Animated.timing(v, { toValue: 1, duration: 1000, easing: Easing.out(Easing.quad), useNativeDriver: native }).start(() => done.current());
  }, [v]);
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        s.heart,
        {
          opacity: v.interpolate({ inputRange: [0, 0.7, 1], outputRange: [1, 1, 0] }),
          transform: [{ translateX: dx }, { translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, -110] }) }, { scale: v.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0.4, 1.1, 0.9] }) }],
        },
      ]}
    >
      <ActionIcon id="pet" size={30} />
    </Animated.View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  scroll: { padding: 16, paddingBottom: 32, gap: 14, maxWidth: 560, width: "100%", alignSelf: "center" },
  header: { flexDirection: "row", alignItems: "center", gap: 10 },
  name: { fontSize: 32, fontWeight: "900", color: C.ink, lineHeight: 36 },
  meta: { fontSize: 14, color: C.sub, fontWeight: "700", marginTop: 2 },
  album: { width: 52, height: 52, borderRadius: 26, backgroundColor: "#fff", alignItems: "center", justifyContent: "center" },
  room: { height: 340, borderRadius: 28, backgroundColor: C.wall, overflow: "hidden", alignItems: "center", justifyContent: "flex-end" },
  stage3d: { height: 400, borderRadius: 28, overflow: "hidden", backgroundColor: "#F4E6D4" },
  toggle: { position: "absolute", top: 12, left: 12, backgroundColor: "rgba(255,255,255,0.9)", borderRadius: 16, paddingHorizontal: 12, paddingVertical: 6, zIndex: 3 },
  failNote: { position: "absolute", top: 52, left: 12, right: 12, fontSize: 11, color: "#fff", textShadowColor: "rgba(0,0,0,0.6)", textShadowRadius: 3 },
  toggleText: { fontSize: 13, fontWeight: "900", color: C.ink },
  night: { backgroundColor: "#C9C3E8" },
  window: { position: "absolute", top: 26, left: 26, width: 92, height: 80, borderRadius: 14, backgroundColor: C.sky, borderWidth: 6, borderColor: "#fff", alignItems: "center", justifyContent: "center" },
  windowBar: { position: "absolute", width: 6, height: "100%", backgroundColor: "#fff" },
  floor: { position: "absolute", left: 0, right: 0, bottom: 0, height: 96, backgroundColor: C.floor },
  rug: { position: "absolute", bottom: 26, width: 250, height: 46, borderRadius: 125, backgroundColor: "#FFB59E" },
  pupWrap: { alignItems: "center", marginBottom: 18 },
  photoHearts: { position: "absolute", left: 0, right: 0, top: "45%", alignItems: "center" },
  photoHint: { color: "#fff", textShadowColor: "rgba(0,0,0,0.45)", textShadowRadius: 4 },
  hint: { position: "absolute", bottom: 8, right: 14, fontSize: 13, color: "#8A5A3A", fontWeight: "700" },
  bubble: { position: "absolute", top: 30, right: 22, maxWidth: "52%", backgroundColor: "#fff", borderRadius: 18, paddingHorizontal: 14, paddingVertical: 10, zIndex: 2 },
  bubbleText: { fontSize: 16, fontWeight: "800", color: C.ink },
  bubbleTail: { position: "absolute", bottom: -8, left: 22, width: 16, height: 16, backgroundColor: "#fff", transform: [{ rotate: "45deg" }] },
  heart: { position: "absolute", top: 40 },
  stats: { backgroundColor: "#fff", borderRadius: 20, padding: 14, gap: 10, flexDirection: "row", flexWrap: "wrap", columnGap: 16 },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: 10, justifyContent: "space-between" },
  action: { flexGrow: 1, flexBasis: "30%", minWidth: 90, minHeight: 72, backgroundColor: "#fff", borderRadius: 18, alignItems: "center", justifyContent: "center", gap: 4 },
  actionText: { fontSize: 13, fontWeight: "800", color: C.ink },
  shutter: { position: "absolute", bottom: 34, left: 12, width: 44, height: 44, borderRadius: 22, backgroundColor: "rgba(255,255,255,0.85)", alignItems: "center", justifyContent: "center", zIndex: 3 },
  shutterIn: { width: 30, height: 30, borderRadius: 15, borderWidth: 3, borderColor: C.ink },
  subRow: { flexDirection: "row", gap: 10 },
  sub: { flex: 1, minHeight: 48, backgroundColor: "#fff", borderRadius: 16, alignItems: "center", justifyContent: "center", borderWidth: 2, borderColor: "#FFD9C9" },
  subText: { fontSize: 14, fontWeight: "900", color: C.ink },
  bond: { textAlign: "center", fontSize: 13, color: C.sub },
  tip: { backgroundColor: "#fff", borderRadius: 20, padding: 16, gap: 4, borderWidth: 2, borderColor: "#FFD9C9" },
  tipH: { fontSize: 16, fontWeight: "900", color: C.ink, marginBottom: 2 },
  tipB: { fontSize: 14, lineHeight: 21, color: C.ink },
  modalBack: { flex: 1, backgroundColor: "rgba(59,42,32,0.45)", alignItems: "center", justifyContent: "center", padding: 24 },
  modal: { backgroundColor: "#fff", borderRadius: 28, padding: 22, alignItems: "center", gap: 10, width: "100%", maxWidth: 400 },
  modalKicker: { fontSize: 13, fontWeight: "900", color: C.accent, letterSpacing: 2 },
  modalH: { fontSize: 24, fontWeight: "900", color: C.ink, textAlign: "center" },
  modalPhoto: { width: "70%", aspectRatio: 3 / 4, borderRadius: 20, overflow: "hidden", backgroundColor: C.wall },
  modalImg: { position: "absolute", top: 0, left: 0, width: "100%", height: "100%" },
  modalB: { fontSize: 16, lineHeight: 25, color: C.ink, textAlign: "center" },
});
