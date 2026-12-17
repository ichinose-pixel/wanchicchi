import * as Haptics from "expo-haptics";
import { Redirect, router } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Animated, Easing, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ActionIcon } from "../components/Icons";
import { PhotoStage } from "../components/PhotoStage";
import { Puppy } from "../components/Puppy";
import { StatBar } from "../components/ui";
import { act, ageDays, idleLine, markSeen, moodOf, STAGES, type ActionId } from "../lib/game";
import { usePet } from "../lib/store";
import { C } from "../lib/theme";
import { hasPhotos, pickShot, sceneForMood, type Scene } from "../media/catalog";

/** お世話のあと数秒だけ見せる場面 */
const ACTION_SCENE: Record<ActionId, Scene> = { feed: "eat", play: "play", walk: "walk", bath: "bath", sleep: "sleep", pet: "pet" };

const ACTIONS: { id: ActionId; label: string }[] = [
  { id: "feed", label: "ごはん" },
  { id: "play", label: "あそぶ" },
  { id: "walk", label: "おさんぽ" },
  { id: "bath", label: "おふろ" },
  { id: "sleep", label: "ねんね" },
];

const native = Platform.OS !== "web";

export default function Home() {
  const { ready, pet, setPet } = usePet();
  const [say, setSay] = useState<string>("");
  const [hearts, setHearts] = useState<number[]>([]);
  const jump = useRef(new Animated.Value(0)).current;
  const breathe = useRef(new Animated.Value(0)).current;
  const sayTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [actionScene, setActionScene] = useState<Scene | null>(null);
  const sceneTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const mood = pet ? moodOf(pet) : "normal";
  const petRef = useRef(pet);
  petRef.current = pet;

  const photo = !!pet && hasPhotos(pet.dogId);
  const shot = pet && photo ? pickShot(pet.dogId!, pet.stage, actionScene ?? sceneForMood(mood)) : null;

  // 見た写真をアルバムに入れる
  useEffect(() => {
    if (shot && pet && !(pet.seen ?? []).includes(shot.key)) setPet((p) => markSeen(p, shot.key));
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

  const run = (id: ActionId) => {
    const r = act(pet, id);
    setPet(r.pet);
    speak(r.say);
    if (r.ok) {
      hop(id === "play" || id === "walk");
      if (id !== "sleep") {
        setActionScene(ACTION_SCENE[id]);
        clearTimeout(sceneTimer.current);
        sceneTimer.current = setTimeout(() => setActionScene(null), id === "pet" ? 3000 : 5000);
      }
      if (id === "pet" || id === "play" || id === "walk") setHearts((h) => [...h, Date.now()]);
      if (native) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    } else if (native) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
    }
  };

  const days = ageDays(pet);
  const together = Math.floor((Date.now() + pet.timeOffset - pet.bornAt) / 86400000) + 1;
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
        </View>

        {shot ? (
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

        <View style={s.stats}>
          <StatBar label="おなか" value={pet.stats.hunger} color={C.hunger} />
          <StatBar label="ごきげん" value={pet.stats.happy} color={C.happy} />
          <StatBar label="きれい" value={pet.stats.clean} color={C.clean} />
          <StatBar label="げんき" value={pet.stats.energy} color={C.energy} />
        </View>

        <View style={s.actions}>
          {ACTIONS.map((a) => (
            <Pressable key={a.id} onPress={() => run(a.id)} style={({ pressed }) => [s.action, pressed && { transform: [{ scale: 0.94 }] }]} accessibilityRole="button" accessibilityLabel={a.label}>
              <ActionIcon id={a.id} />
              <Text style={s.actionText}>{a.label}</Text>
            </Pressable>
          ))}
        </View>
        <Text style={s.bond}>
          なかよし度 {pet.bond}・年齢 {days.toFixed(1)}日
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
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
  header: { flexDirection: "row", alignItems: "center", gap: 12 },
  name: { fontSize: 32, fontWeight: "900", color: C.ink, lineHeight: 36 },
  meta: { fontSize: 14, color: C.sub, fontWeight: "700", marginTop: 2 },
  album: { width: 52, height: 52, borderRadius: 26, backgroundColor: "#fff", alignItems: "center", justifyContent: "center" },
  room: { height: 340, borderRadius: 28, backgroundColor: C.wall, overflow: "hidden", alignItems: "center", justifyContent: "flex-end" },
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
  action: { flexGrow: 1, flexBasis: "17%", minWidth: 62, minHeight: 76, backgroundColor: "#fff", borderRadius: 18, alignItems: "center", justifyContent: "center", gap: 4 },
  actionText: { fontSize: 13, fontWeight: "800", color: C.ink },
  bond: { textAlign: "center", fontSize: 13, color: C.sub },
});
