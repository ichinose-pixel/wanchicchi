import * as Haptics from "expo-haptics";
import { Redirect, router, useIsFocused } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { Animated, Easing, Image, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ActionIcon, UiIcon } from "../components/Icons";
import { CareButton, RailButton, StatRing, TabBar } from "../components/Hud";
import { PhotoStage } from "../components/PhotoStage";
import { Puppy } from "../components/Puppy";
import { Button } from "../components/ui";
import { act, ageDays, clearCelebration, idleLine, markSeen, moodOf, nextStage, nowFor, STAGES, treatsLeft, type ActionId } from "../lib/game";
import { GrowthModal, type GrowthShow } from "../components/GrowthModal";
import { PERSONALITIES } from "../lib/personality";
import { capToStage, heightCm, STAGE_DAYS } from "../three/growth";
import type { BrainEvent, Trick } from "../three/brain";
import type { Stage } from "../lib/types";
import { dayNumber, milestoneById } from "../lib/milestones";
import { requestPermission } from "../lib/notify";
import { useSettings } from "../lib/settings";
import { usePet } from "../lib/store";
import { C, R, SHADOW, SHADOW_S, T } from "../lib/theme";
import { hasPhotos, pickShot, sceneForMood, type Scene } from "../media/catalog";
import type { Command } from "../three/brain";
import { DogWorld, type WorldCommand } from "../three/DogWorld";
import { modelFor } from "../three/models";
import { preloadModel } from "../three/load";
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
  const focused = useIsFocused();
  // 3D の犬が出てきたか（成長の瞬間は、犬が見えてから始める）
  const [worldReady, setWorldReady] = useState(false);
  useEffect(() => {
    if (focused) return;
    setWorldReady(false);
    // 成長の瞬間の途中でほかの画面へ行ったら、戻ってきたときにやり直す
    growRun.current += 1;
    growTimers.current.forEach(clearTimeout);
    setGrowing(null);
  }, [focused]);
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
  const [camera, setCamera] = useState(false);
  const [lastShot, setLastShot] = useState<string | null>(null);
  const inset = useSafeAreaInsets();
  // 成長の瞬間：sleep（前の姿で眠っている）→ wake（起きてのび。ここで大きくなる）→ 見せ終わり
  const [growing, setGrowing] = useState<{ phase: "sleep" | "wake"; from: Stage; to: Stage; before: string | null } | null>(null);
  const [growShow, setGrowShow] = useState<GrowthShow | null>(null);
  const growTimers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const growRun = useRef(0);

  const mood = pet ? moodOf(pet) : "normal";
  const petRef = useRef(pet);
  petRef.current = pet;

  const photo = !!pet && hasPhotos(pet.dogId);
  // 成長の瞬間を見せるまでは、前の段階の姿（モデルと大きさ）のまま
  const pendingGrow = !!pet && pet.stage > pet.grownSeen;
  const shownStage: Stage = pet ? (growing ? (growing.phase === "sleep" ? growing.from : growing.to) : pendingGrow ? pet.grownSeen : pet.stage) : 0;
  const model = pet ? modelFor(pet.dogId, shownStage) : null;
  const show3d = !!model && view3d && !failed3d;
  const shot = pet && photo && !show3d ? pickShot(pet.dogId!, pet.stage, actionScene ?? sceneForMood(mood)) : null;

  // 成長の瞬間を始める（3Dのときは演出。写真やイラストのときはお祝いだけ）
  useEffect(() => {
    if (!pet || !focused || !pendingGrow || growing || growShow || pet.celebrate.length) return;
    if (show3d && !worldReady) return;
    const from = pet.grownSeen;
    const to = pet.stage;
    const age = ageDays(pet);
    const cm = { cmFrom: heightCm(capToStage(age, from)), cmTo: heightCm(age) };
    if (!show3d) {
      setGrowShow({ from, to, before: null, after: null, ...cm });
      return;
    }
    if (pet.sleeping) setPet((p) => ({ ...p, sleeping: false }));
    setGrowing({ phase: "sleep", from, to, before: null });
    send({ type: "sleep", now: true });
    speak("すやすや…（なんだか様子が…？）", 3400);
    // 次の段階のモデルを、眠っている間に読んでおく
    const next = modelFor(pet.dogId, to);
    if (next) preloadModel(next.src);
    // 時間とコマ数の両方を待つ（遅い端末でも、眠った姿・起きた姿が画面に届いてから撮る）
    const run = growRun.current + 1;
    growRun.current = run;
    const alive = () => growRun.current === run;
    const wait = (ms: number) => new Promise<void>((done) => growTimers.current.push(setTimeout(done, ms)));
    (async () => {
      await wait(1800);
      const before = alive() ? ((await capture.current?.(20)) ?? null) : null;
      if (!alive()) return;
      setGrowing((g) => (g ? { ...g, before } : g));
      setGrowing((g) => (g ? { ...g, phase: "wake" } : g));
      send({ type: "stretch" });
      speak("ふわぁ…のびーっ！", 3000);
      if (native && settings.haptics) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      await wait(3600);
      const after = alive() ? ((await capture.current?.(40)) ?? null) : null;
      if (!alive()) return;
      setGrowing((g) => {
        if (g) setGrowShow({ from: g.from, to: g.to, before: g.before, after, ...cm });
        return g;
      });
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingGrow, focused, worldReady, pet?.celebrate.length, show3d, !!growShow]);
  useEffect(
    () => () => {
      growRun.current += 1;
      growTimers.current.forEach(clearTimeout);
    },
    [],
  );

  const finishGrow = async () => {
    const g = growShow;
    if (!g || !pet) return;
    const at = Date.now();
    if (g.before) await savePhoto(g.before, at, `growth:${g.to}:before`).catch(() => {});
    if (g.after) await savePhoto(g.after, at + 1, `growth:${g.to}:after`).catch(() => {});
    setPet((p) => ({ ...p, grownSeen: Math.max(p.grownSeen, g.to) as Stage }));
    setGrowShow(null);
    setGrowing(null);
  };

  const onWorldEvent = useCallback((e: BrainEvent) => {
    if (e === "ignoredCall") speak("…（知らんぷりして走っていった）", 2600);
    if (e === "showOff") speak("みてて！", 1800);
    if (e === "pickSlipper") speak("スリッパ、もらった！", 2000);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
    setLastShot(uri);
    await savePhoto(uri).catch(() => {});
    speak("パシャ！アルバムに入れたよ");
    if (native && settings.haptics) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
  };

  const days = ageDays(pet);
  const next = pet.growthPaused ? null : nextStage(pet);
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

  const stageFrom = STAGE_DAYS[shownStage];
  const stageTo = STAGE_DAYS[shownStage + 1];
  const stageProgress = stageTo === undefined ? 1 : Math.max(0, Math.min(1, (days - stageFrom) / (stageTo - stageFrom)));
  const nextText = next ? `「${next.label}」まで あと${next.days < 1 ? `${Math.max(1, Math.round(next.days * 24))}時間` : `${Math.ceil(next.days)}日`}` : "";
  const known = (Object.keys(pet.tricks) as Trick[]).filter((k) => (pet.tricks[k as keyof typeof pet.tricks] ?? 0) >= 4);
  const night = mood === "sleeping" || mood === "sleepy";
  const hudOn = !camera && !growShow;

  const bubble = say ? (
    <View style={s.bubble} pointerEvents="none">
      <Text style={s.bubbleText}>{say}</Text>
      <View style={s.bubbleTail} />
    </View>
  ) : null;
  const heartLayer = (
    <View style={s.photoHearts} pointerEvents="none">
      {hearts.map((h) => (
        <Heart key={h} onDone={() => setHearts((list) => list.filter((x) => x !== h))} />
      ))}
    </View>
  );

  return (
    <View style={s.root}>
      <View style={s.stage}>
        {show3d && model ? (
          // 別の画面を開いている間は 3D を外す（電池の節約。戻ると描き直す）
          focused ? (
            <Safe3D onError={fail3d}>
              <DogWorld
                model={model}
                ageDays={growing?.phase === "wake" || !pendingGrow ? ageDays(pet) : capToStage(ageDays(pet), shownStage)}
                stage={shownStage}
                personality={pet.personality}
                known={known}
                mood={growing ? "normal" : mood}
                cmd={worldCmd}
                onPet={() => run("pet")}
                onError={fail3d}
                outfit={pet.outfit}
                onCapture={onCapture}
                onEvent={onWorldEvent}
                onReady={() => setWorldReady(true)}
              />
            </Safe3D>
          ) : null
        ) : shot ? (
          <Pressable style={{ flex: 1 }} onPress={() => run("pet")} accessibilityRole="button" accessibilityLabel={`${pet.name}をなでる`}>
            <PhotoStage shot={shot} fill />
          </Pressable>
        ) : (
          <View style={[s.room, night ? s.night : null]}>
            <View style={[s.window, night ? { backgroundColor: "#4A5A92" } : null]}>
              <View style={s.windowBar} />
              <View style={[s.windowBar, { transform: [{ rotate: "90deg" }] }]} />
            </View>
            <View style={s.floor} />
            <View style={s.rug} />
            <Pressable onPress={() => run("pet")} accessibilityRole="button" accessibilityLabel={`${pet.name}をなでる`} style={s.pupWrap}>
              <Animated.View style={{ transform: [{ translateY: jump }, { scaleY }] }}>
                <Puppy traits={pet.traits} stage={pet.stage} mood={mood} size={230} uid="home" />
              </Animated.View>
            </Pressable>
          </View>
        )}
        {bubble}
        {heartLayer}
        {flash ? <Flash key={flash} /> : null}

        {hudOn ? (
          <>
            {/* 上：名前と育ち具合、ようすの輪、メニュー */}
            <View style={[s.hud, { paddingTop: inset.top + 8 }]} pointerEvents="box-none">
              <View style={s.nameCard}>
                <View style={s.nameRow}>
                  <Text style={s.name} numberOfLines={1}>
                    {pet.name}
                  </Text>
                  <View style={s.stageChip}>
                    <Text style={s.stageChipText}>{STAGES[shownStage].label}</Text>
                  </View>
                </View>
                <Text style={s.meta} numberOfLines={1}>
                  うちに来て{together}日目{pet.growthPaused ? "・成長おやすみ中" : ""}
                  {pet.personality && !pendingGrow ? `・${PERSONALITIES[pet.personality].label}` : ""}
                </Text>
                {nextText ? (
                  <View style={s.grow} accessibilityLabel={nextText}>
                    <View style={s.growTrack}>
                      <View style={[s.growFill, { width: `${Math.max(6, stageProgress * 100)}%` }]} />
                    </View>
                    <Text style={s.growText}>{nextText}</Text>
                  </View>
                ) : (
                  <Text style={s.growText}>なかよし度 {pet.bond}</Text>
                )}
              </View>
              <Pressable onPress={() => router.push("/settings")} style={({ pressed }) => [s.menu, pressed && { transform: [{ scale: 0.93 }] }]} accessibilityRole="button" accessibilityLabel="せってい">
                <UiIcon id="menu" size={24} />
              </Pressable>
            </View>
            <View style={[s.rings, { top: inset.top + 112 }]} pointerEvents="box-none">
              <StatRing icon="feed" value={pet.stats.hunger} color={C.hunger} label="おなか" />
              <StatRing icon="pet" value={pet.stats.happy} color={C.happy} label="ごきげん" />
              <StatRing icon="bath" value={pet.stats.clean} color={C.clean} label="きれい" />
              <StatRing icon="sleep" value={pet.stats.energy} color={C.energy} label="げんき" />
            </View>

            {/* 右：道具 */}
            <View style={[s.railCol, { top: inset.top + 112 }]} pointerEvents="box-none">
              {show3d ? <RailButton icon="camera" label="カメラ" onPress={() => setCamera(true)} /> : null}
              <RailButton icon="trick" label="しつけ" onPress={() => setSheet("trick")} />
              <RailButton icon="outfit" label="きせかえ" onPress={() => setSheet("outfit")} />
              {photo && model ? (
                <Pressable
                  onPress={() => {
                    setFailed3d(null);
                    setView3d(!show3d);
                  }}
                  style={s.viewSwitch}
                  accessibilityRole="button"
                  accessibilityLabel={show3d ? "写真で見る" : "3Dで見る"}
                >
                  <Text style={s.viewSwitchText}>{show3d ? "写真で見る" : "3Dで見る"}</Text>
                </Pressable>
              ) : null}
            </View>

            {failed3d && !show3d ? (
              <Text style={s.failNote} numberOfLines={2}>
                3Dを表示できませんでした（{failed3d.slice(0, 80)}）
              </Text>
            ) : null}
            <Text style={s.hint} pointerEvents="none">
              {show3d ? `${pet.name}をタップでなでる・床をタップで呼ぶ` : "タップでなでる"}
            </Text>
          </>
        ) : null}

        {camera ? (
          <CameraMode
            top={inset.top}
            onShoot={shoot}
            onClose={() => setCamera(false)}
            onAlbum={() => {
              setCamera(false);
              router.replace("/album");
            }}
            last={lastShot}
          />
        ) : null}
      </View>

      {!camera ? (
        <>
          {!settings.tutorialDone ? (
            <View style={s.tip}>
              <Text style={s.tipH}>{pet.name}との暮らしかた</Text>
              <Text style={s.tipB}>・{model ? "犬をタップするとなでられます。床をタップすると、そこへ来てくれます" : "写真をタップすると、なでてあげられます"}</Text>
              <Text style={s.tipB}>・輪が減ってきたら、下のボタンでお世話してあげてね</Text>
              <Text style={s.tipB}>・本当の時間といっしょに、少しずつ大きくなります。放っておいても、いなくなったりはしません</Text>
              <Button label="わかった" kind="ghost" onPress={() => update({ tutorialDone: true })} style={{ marginTop: 6, minHeight: 44 }} />
            </View>
          ) : askNotify ? (
            <View style={s.tip}>
              <Text style={s.tipH}>{pet.name}がおなかをすかせたら、お知らせしますか？</Text>
              <Text style={s.tipB}>夜（21時〜8時）は鳴らしません。せっていからいつでも変えられます。</Text>
              <View style={{ flexDirection: "row", gap: 10, marginTop: 6 }}>
                <Button label="あとで" kind="ghost" style={{ flex: 1, minHeight: 44 }} onPress={() => answerNotify(false)} />
                <Button label="お知らせする" style={{ flex: 1, minHeight: 44 }} onPress={() => answerNotify(true)} />
              </View>
            </View>
          ) : null}
          <View style={s.dock}>
            {ACTIONS.map((a) => (
              <CareButton key={a.id} id={a.id} label={a.label} badge={a.id === "treat" ? String(treats) : undefined} onPress={() => run(a.id)} />
            ))}
          </View>
          <TabBar current="home" />
        </>
      ) : null}

      <TrickSheet pet={pet} days={days} visible={sheet === "trick" && !celebrating} onClose={() => setSheet(null)} onTry={tryTrick} />
      <OutfitSheet pet={pet} visible={sheet === "outfit" && !celebrating} onClose={() => setSheet(null)} onPick={(kind, id) => setPet((p) => ({ ...p, outfit: { ...p.outfit, [kind]: id } }))} />

      <GrowthModal pet={pet} show={growShow} onClose={finishGrow} />

      <Modal visible={!!celebrating && !growShow} transparent animationType="fade" onRequestClose={() => celebrating && setPet((p) => clearCelebration(p, celebrating.id))}>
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
    </View>
  );
}

/** 撮影モード：まわりの表示を消して、枠と大きなシャッターだけにする */
function CameraMode({ top, onShoot, onClose, onAlbum, last }: { top: number; onShoot: () => void; onClose: () => void; onAlbum: () => void; last: string | null }) {
  const inset = useSafeAreaInsets();
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      <View style={[s.camTop, { paddingTop: top + 10 }]} pointerEvents="box-none">
        <Pressable onPress={onClose} style={s.camClose} accessibilityRole="button" accessibilityLabel="撮影をやめる" hitSlop={8}>
          <UiIcon id="close" size={22} />
        </Pressable>
        <View style={s.camTitle}>
          <Text style={s.camTitleText}>撮影モード</Text>
        </View>
        <View style={{ width: 44 }} />
      </View>
      {/* 構図の目安（四すみの線） */}
      <View style={[s.corner, { top: top + 74, left: 20, borderTopWidth: 3, borderLeftWidth: 3 }]} pointerEvents="none" />
      <View style={[s.corner, { top: top + 74, right: 20, borderTopWidth: 3, borderRightWidth: 3 }]} pointerEvents="none" />
      <View style={[s.corner, { bottom: 150 + inset.bottom, left: 20, borderBottomWidth: 3, borderLeftWidth: 3 }]} pointerEvents="none" />
      <View style={[s.corner, { bottom: 150 + inset.bottom, right: 20, borderBottomWidth: 3, borderRightWidth: 3 }]} pointerEvents="none" />
      <Text style={[s.camHint, { bottom: 132 + inset.bottom }]} pointerEvents="none">
        犬をタップでなでる・床をタップで呼んで、いい瞬間に
      </Text>
      <View style={[s.camBar, { paddingBottom: inset.bottom + 18 }]}>
        <Pressable onPress={onAlbum} style={s.camThumb} accessibilityRole="button" accessibilityLabel="アルバムを見る">
          {last ? <Image source={{ uri: last }} style={s.camThumbImg} /> : <UiIcon id="album" size={24} color="#fff" />}
        </Pressable>
        <Pressable onPress={onShoot} style={({ pressed }) => [s.shutter, pressed && { transform: [{ scale: 0.92 }] }]} accessibilityRole="button" accessibilityLabel="写真を撮る">
          <View style={s.shutterIn} />
        </Pressable>
        <View style={{ width: 52 }} />
      </View>
    </View>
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
  // 犬のいる舞台。画面いっぱいに広げ、下だけ丸める
  stage: { flex: 1, borderBottomLeftRadius: R.xl, borderBottomRightRadius: R.xl, overflow: "hidden", backgroundColor: "#F4E6D4" },
  room: { flex: 1, backgroundColor: C.wall, alignItems: "center", justifyContent: "flex-end" },
  night: { backgroundColor: "#C9C3E8" },
  window: { position: "absolute", top: 150, left: 26, width: 92, height: 80, borderRadius: 14, backgroundColor: C.sky, borderWidth: 6, borderColor: "#fff", alignItems: "center", justifyContent: "center" },
  windowBar: { position: "absolute", width: 6, height: "100%", backgroundColor: "#fff" },
  floor: { position: "absolute", left: 0, right: 0, bottom: 0, height: 120, backgroundColor: C.floor },
  rug: { position: "absolute", bottom: 40, width: 250, height: 46, borderRadius: 125, backgroundColor: "#FFB59E" },
  pupWrap: { alignItems: "center", marginBottom: 40 },

  // 上の表示
  hud: { position: "absolute", left: 0, right: 0, top: 0, flexDirection: "row", alignItems: "flex-start", paddingHorizontal: 14, gap: 10 },
  nameCard: { flex: 1, maxWidth: 300, backgroundColor: "rgba(255,255,255,0.94)", borderRadius: R.l, paddingHorizontal: 16, paddingVertical: 10, gap: 2, ...SHADOW_S },
  nameRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  name: { fontSize: T.h2 + 2, fontWeight: "900", color: C.ink, flexShrink: 1 },
  stageChip: { backgroundColor: C.accentSoft, borderRadius: 999, paddingHorizontal: 9, paddingVertical: 2 },
  stageChipText: { fontSize: T.tiny + 1, fontWeight: "900", color: C.accentDark },
  meta: { fontSize: T.small - 1, color: C.sub, fontWeight: "700" },
  grow: { gap: 3, marginTop: 4 },
  growTrack: { height: 6, borderRadius: 3, backgroundColor: "#F3E4D3", overflow: "hidden" },
  growFill: { height: 6, borderRadius: 3, backgroundColor: C.accent },
  growText: { fontSize: T.tiny, fontWeight: "800", color: C.sub },
  menu: { width: 44, height: 44, borderRadius: 22, backgroundColor: "rgba(255,255,255,0.94)", alignItems: "center", justifyContent: "center", ...SHADOW_S },
  rings: { position: "absolute", left: 14, gap: 8 },
  railCol: { position: "absolute", right: 8, gap: 10, alignItems: "center" },
  viewSwitch: { minWidth: 44, height: 30, borderRadius: 15, paddingHorizontal: 10, backgroundColor: "rgba(59,42,32,0.55)", alignItems: "center", justifyContent: "center", marginTop: 2 },
  viewSwitchText: { fontSize: T.tiny + 1, fontWeight: "900", color: "#fff" },
  failNote: { position: "absolute", bottom: 40, left: 12, right: 12, fontSize: 11, color: "#fff", textShadowColor: "rgba(0,0,0,0.6)", textShadowRadius: 3 },
  hint: { position: "absolute", bottom: 12, left: 0, right: 0, textAlign: "center", fontSize: T.tiny + 1, fontWeight: "800", color: "#fff", textShadowColor: "rgba(59,42,32,0.55)", textShadowRadius: 4 },

  // ふきだしとハート
  photoHearts: { position: "absolute", left: 0, right: 0, top: "45%", alignItems: "center" },
  bubble: { position: "absolute", top: "34%", alignSelf: "center", maxWidth: "62%", backgroundColor: "#fff", borderRadius: 18, paddingHorizontal: 14, paddingVertical: 10, zIndex: 2, ...SHADOW_S },
  bubbleText: { fontSize: T.body + 1, fontWeight: "800", color: C.ink, textAlign: "center" },
  bubbleTail: { position: "absolute", bottom: -7, alignSelf: "center", width: 14, height: 14, backgroundColor: "#fff", transform: [{ rotate: "45deg" }] },
  heart: { position: "absolute", top: 40 },

  // 下：お世話
  dock: { flexDirection: "row", marginHorizontal: 12, marginTop: 10, marginBottom: 10, paddingVertical: 10, paddingHorizontal: 4, backgroundColor: "#fff", borderRadius: R.l, ...SHADOW_S },
  tip: { marginHorizontal: 12, marginTop: 10, backgroundColor: "#fff", borderRadius: R.l - 4, padding: 14, gap: 3, ...SHADOW_S },
  tipH: { fontSize: T.body + 1, fontWeight: "900", color: C.ink, marginBottom: 2 },
  tipB: { fontSize: T.small, lineHeight: 20, color: C.ink },

  // 撮影モード
  camTop: { position: "absolute", left: 0, right: 0, top: 0, flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 14 },
  camClose: { width: 44, height: 44, borderRadius: 22, backgroundColor: "rgba(255,255,255,0.94)", alignItems: "center", justifyContent: "center" },
  camTitle: { backgroundColor: "rgba(59,42,32,0.55)", borderRadius: 999, paddingHorizontal: 14, paddingVertical: 6 },
  camTitleText: { fontSize: T.small, fontWeight: "900", color: "#fff" },
  corner: { position: "absolute", width: 28, height: 28, borderColor: "rgba(255,255,255,0.9)" },
  camHint: { position: "absolute", left: 0, right: 0, textAlign: "center", fontSize: T.tiny + 1, fontWeight: "800", color: "#fff", textShadowColor: "rgba(59,42,32,0.6)", textShadowRadius: 4 },
  camBar: { position: "absolute", left: 0, right: 0, bottom: 0, flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 32, paddingTop: 18, backgroundColor: "rgba(59,42,32,0.35)" },
  camThumb: { width: 52, height: 52, borderRadius: 14, overflow: "hidden", borderWidth: 2, borderColor: "#fff", alignItems: "center", justifyContent: "center", backgroundColor: "rgba(255,255,255,0.2)" },
  camThumbImg: { width: "100%", height: "100%" },
  shutter: { width: 76, height: 76, borderRadius: 38, borderWidth: 5, borderColor: "#fff", alignItems: "center", justifyContent: "center" },
  shutterIn: { width: 58, height: 58, borderRadius: 29, backgroundColor: "#fff" },

  // お祝い
  modalBack: { flex: 1, backgroundColor: C.scrim, alignItems: "center", justifyContent: "center", padding: 24 },
  modal: { backgroundColor: "#fff", borderRadius: 28, padding: 22, alignItems: "center", gap: 10, width: "100%", maxWidth: 400, ...SHADOW },
  modalKicker: { fontSize: 13, fontWeight: "900", color: C.accent, letterSpacing: 2 },
  modalH: { fontSize: 24, fontWeight: "900", color: C.ink, textAlign: "center" },
  modalPhoto: { width: "70%", aspectRatio: 3 / 4, borderRadius: 20, overflow: "hidden", backgroundColor: C.wall },
  modalImg: { position: "absolute", top: 0, left: 0, width: "100%", height: "100%" },
  modalB: { fontSize: 16, lineHeight: 25, color: C.ink, textAlign: "center" },
});
