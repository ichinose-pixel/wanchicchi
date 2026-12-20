import * as Haptics from "expo-haptics";
import { Redirect, router, useIsFocused, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { Image, Modal, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { UiIcon } from "../components/Icons";
import { CareButton, glow, Points, RailButton, StatMeters, TabBar } from "../components/Hud";
import { Coach } from "../components/Coach";
import { NeedsSheet } from "../components/NeedsSheet";
import { topNeed } from "../lib/needs";
import { heightOf } from "../lib/breeds";
import { CameraMode, Flash, Heart } from "../components/StageOverlays";
import { Button } from "../components/ui";
import { act, ageDays, clearCelebration, idleLine, moodOf, nextStage, nowFor, STAGES, treatsLeft, type ActionId } from "../lib/game";
import { GrowthModal, type GrowthShow } from "../components/GrowthModal";
import { PERSONALITIES } from "../lib/personality";
import { capToStage, heightCm, STAGE_DAYS } from "../three/growth";
import type { BrainEvent, Trick } from "../three/brain";
import type { Stage } from "../lib/types";
import { dayNumber, milestoneById } from "../lib/milestones";
import { requestPermission } from "../lib/notify";
import { useSettings } from "../lib/settings";
import { usePet } from "../lib/store";
import { C, HAIR, R, T } from "../lib/theme";
import type { Command } from "../three/brain";
import { DogWorld, type WorldCommand } from "../three/DogWorld";
import { modelFor } from "../three/models";
import { petCoat, petModel } from "../lib/look";
import { preloadModel } from "../three/load";
import { Safe3D } from "../three/Safe3D";
import type { Capture } from "../three/DogWorld";
import { OutfitSheet, TrickSheet } from "../components/Sheets";
import { ViewPanel } from "../components/ViewPanel";
import { Music } from "../components/Music";
import { CustomModelBanner } from "../components/CustomModelBanner";
import { sfx, type SfxId } from "../lib/sound";
import { practice, TRICKS, type TrickId } from "../lib/tricks";
import { savePhoto } from "../lib/photos";
import { comeHome } from "../lib/outing";
import { dailyBonus, giveSnack, itemById } from "../lib/shop";
import type { Deco } from "../three/Room";

const ACTIONS: { id: ActionId; label: string }[] = [
  { id: "feed", label: "ごはん" },
  { id: "treat", label: "おやつ" },
  { id: "play", label: "あそぶ" },
  { id: "walk", label: "おさんぽ" },
  { id: "bath", label: "おふろ" },
  { id: "sleep", label: "ねんね" },
];

const native = Platform.OS !== "web";
/** お世話の結果を出す合図（3Dの犬の見せ場が終わったとき）。ないものは少し待ってから */
const CARE_CUE: Partial<Record<ActionId, BrainEvent>> = { feed: "ateFood", treat: "ateTreat", bath: "bathDone", play: "dropBall", walk: "lapDone" };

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
  const sayTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  // 演出のあとに結果を出すのを待っているお世話
  const careRef = useRef<ActionId | null>(null);
  const careTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const trickTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [holdCele, setHoldCele] = useState(false);
  const celeTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const finishRef = useRef<((e: BrainEvent) => void) | null>(null);

  const [failed3d, setFailed3d] = useState<string | null>(null);
  // 3D をやり直すたびに増やす（Safe3D を作り直す）
  const [retry3d, setRetry3d] = useState(0);
  // お世話の道具（下から出る）
  const [tray, setTray] = useState(false);
  // 見え方（ズーム・見おろす角度）のパネル
  const [viewOpen, setViewOpen] = useState(false);
  // ようすの説明
  const [needsOpen, setNeedsOpen] = useState(false);
  // できたことのお祝いに使う、その場の写真
  const [celeShot, setCeleShot] = useState<string | null>(null);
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

  const { give } = useLocalSearchParams<{ give?: string }>();
  // ほねが増えたときの小さなお知らせ
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const notice = (text: string) => {
    setToast(text);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 3200);
  };

  const mood = pet ? moodOf(pet) : "normal";
  // この時刻までは、ひとりごと（idleLine）を言わない
  const quietUntil = useRef(0);
  const petRef = useRef(pet);
  petRef.current = pet;

  // 成長の瞬間を見せるまでは、前の段階の姿（モデルと大きさ）のまま
  const pendingGrow = !!pet && pet.stage > pet.grownSeen;
  const shownStage: Stage = pet ? (growing ? (growing.phase === "sleep" ? growing.from : growing.to) : pendingGrow ? pet.grownSeen : pet.stage) : 0;
  const model = pet ? petModel(pet, modelFor(pet.dogId, shownStage)) : null;
  const coat = pet ? petCoat(pet, model) : null;
  const show3d = !!model && !failed3d;
  const decoOf = (id: string | null | undefined) => {
    const i = itemById(id);
    return i ? { id: i.id, color: i.color ?? "#ccc", accent: i.accent } : null;
  };
  const deco: Deco | undefined = pet ? { bed: decoOf(pet.room.bed), rug: decoOf(pet.room.rug), toy: decoOf(pet.room.toy) } : undefined;

  // 成長の瞬間を始める（3Dのときは演出。3Dが出せないときはお祝いだけ）
  useEffect(() => {
    if (!pet || !focused || !pendingGrow || growing || growShow || pet.celebrate.length) return;
    if (show3d && !worldReady) return;
    const from = pet.grownSeen;
    const to = pet.stage;
    const age = ageDays(pet);
    const k = heightOf(pet.dogId);
    const cm = { cmFrom: heightCm(capToStage(age, from), k), cmTo: heightCm(age, k) };
    if (!show3d) {
      setGrowShow({ from, to, before: null, after: null, ...cm });
      return;
    }
    if (pet.sleeping) setPet((p) => ({ ...p, sleeping: false }));
    setGrowing({ phase: "sleep", from, to, before: null });
    send({ type: "sleep", now: true });
    speak("すやすや…（なんだか様子が…？）", 3400);
    // 次の段階のモデルを、眠っている間に読んでおく
    const next = petModel(pet, modelFor(pet.dogId, to));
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
        if (g) {
          setGrowShow({ from: g.from, to: g.to, before: g.before, after, ...cm });
          sfx("fanfare");
        }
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
    finishRef.current?.(e);
    if (e === "ignoredCall") speak("…（知らんぷりして走っていった）", 2600);
    if (e === "showOff") speak("みてて！", 1800);
    if (e === "pickSlipper") speak("スリッパ、もらった！", 2000);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // おでかけの途中でアプリを閉じていたら、帰ってきたことにする
  useEffect(() => {
    if (focused && pet?.outing) setPet((p) => (p.outing ? comeHome(p).pet : p));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focused, !!pet?.outing]);

  // その日はじめて開いたら、ほねのボーナス
  useEffect(() => {
    const p = petRef.current;
    if (!focused || !p) return;
    const r = dailyBonus(p);
    if (!r.got) return;
    setPet(r.pet);
    notice(`今日のほね +${r.got}`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focused, !!pet]);

  // ショップの「あげる」から来たら、おやつをあげる
  useEffect(() => {
    const p = petRef.current;
    if (!focused || !give || !p || !worldReady && show3d) return;
    router.setParams({ give: undefined });
    const r = giveSnack(p, give);
    setPet(r.pet);
    // ごきげんが変わっても、ひとりごとで上書きしない
    quietUntil.current = Date.now() + 3500;
    speak(r.say, 3500);
    if (r.ok) {
      if (show3d) send({ type: "treat", snack: give });
      setHearts((h) => [...h, Date.now()]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focused, give, worldReady]);

  // できたことのお祝いが出たら、その場の犬を撮って見せる
  const celeId = pet?.celebrate[0] ?? null;
  useEffect(() => {
    if (!celeId || !worldReady) return;
    let live = true;
    capture.current?.(20)?.then((uri) => live && setCeleShot(uri ?? null)).catch(() => {});
    return () => {
      live = false;
      setCeleShot(null);
    };
  }, [celeId, worldReady]);

  // ときどき話しかけてくる。部屋に来てすぐや、気分が変わった瞬間には話さない（まず犬の様子を見てもらう）
  useEffect(() => {
    if (!pet) return;
    const talk = () => {
      const p = petRef.current;
      if (p && Date.now() > quietUntil.current) speak(idleLine(p, moodOf(p)), 4000);
    };
    let id: ReturnType<typeof setInterval> | undefined;
    const first = setTimeout(() => {
      talk();
      id = setInterval(talk, 20000);
    }, 9000);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [!!pet]);

  if (!ready) return null;
  if (!pet) return <Redirect href="/" />;

  function speak(text: string, ms = 2600) {
    setSay(text);
    clearTimeout(sayTimer.current);
    sayTimer.current = setTimeout(() => setSay(""), ms);
  }

  const send = (c: Command) => setWorldCmd((w) => ({ n: (w?.n ?? 0) + 1, c }));

  // お世話の結果（ことば・ハート・ゲージ・お祝い）は、3Dの演出の見せ場が終わってから出す。
  // 例：おふろは泡が出て、ぶるぶるしたあと。ごはんは食べ終わったあと
  const finishCare = (id: ActionId) => {
    clearTimeout(careTimer.current);
    careRef.current = null;
    const r = act(petRef.current ?? pet, id);
    petRef.current = r.pet;
    // 「できたこと」のお祝いは、犬のひとことを読んでから
    if (r.pet.celebrate.length) {
      setHoldCele(true);
      clearTimeout(celeTimer.current);
      celeTimer.current = setTimeout(() => {
        setHoldCele(false);
        sfx("fanfare");
      }, 1800);
    } else if (r.ok && id !== "pet") sfx("chime");
    setPet(r.pet);
    quietUntil.current = Date.now() + 3200;
    speak(r.say, 3000);
    if (r.ok) {
      if (id === "pet" || id === "play" || id === "walk" || id === "bath" || id === "feed" || id === "treat") setHearts((h) => [...h, Date.now()]);
      if (native && settings.haptics) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }
  };
  finishRef.current = (e) => {
    const id = careRef.current;
    if (id && CARE_CUE[id] === e) finishCare(id);
  };

  /** お世話ごとの効果音（できなかったときは oops） */
  const CARE_SFX: Partial<Record<ActionId, SfxId>> = { pet: "pet", feed: "crunch", treat: "crunch", bath: "bubbles", play: "whoosh", walk: "tap" };
  const run = (id: ActionId) => {
    // 前のお世話の結果がまだなら、先に出してしまう
    if (careRef.current) finishCare(careRef.current);
    const r = act(pet, id);
    sfx(r.ok ? (CARE_SFX[id] ?? "tap") : "oops");
    // できないとき（おなかいっぱい など）や、眠る・起きる、3Dがないときは、すぐに結果を出す
    if (!r.ok || id === "sleep" || !show3d) {
      setPet(r.pet);
      quietUntil.current = Date.now() + 2600;
      speak(r.say);
      if (r.ok && show3d) send({ type: r.pet.sleeping ? "sleep" : "wake" });
      if (r.ok && (id === "pet" || id === "play" || id === "walk")) setHearts((h) => [...h, Date.now()]);
      if (native && settings.haptics) {
        if (r.ok) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
        else Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
      }
      return;
    }
    if (id === "play") send({ type: "play", ball: { x: (Math.random() * 2 - 1) * 1.2, z: -0.4 - Math.random() * 0.6 } });
    else send({ type: id });
    // お世話の様子が見えるよう、トレイを閉じる
    setTray(false);
    // 演出のあいだは、ひとりごとを言わない
    setSay("");
    quietUntil.current = Date.now() + 15000;
    careRef.current = id;
    clearTimeout(careTimer.current);
    // 合図が来ないとき（なでる、または演出が途中で止まったとき）は、時間で出す
    careTimer.current = setTimeout(() => careRef.current === id && finishCare(id), CARE_CUE[id] ? 12000 : 900);
  };

  const tryTrick = (id: TrickId) => {
    setSheet(null);
    setTray(false);
    if (careRef.current) finishCare(careRef.current);
    const r = practice(petRef.current ?? pet, id);
    setPet(r.pet);
    // 覚えた・できたのお祝いは、芸を見せてから
    setHoldCele(true);
    const call = TRICKS.find((t) => t.id === id)!.call;
    if (show3d) send({ type: "trick", trick: r.did });
    // 呼びかけ（「おすわり！」）を先に。結果は、犬が動いてから
    speak(call, 1800);
    quietUntil.current = Date.now() + 5000;
    clearTimeout(trickTimer.current);
    trickTimer.current = setTimeout(() => {
      setHoldCele(false);
      speak(r.say, 3000);
      sfx(r.ok ? "chime" : "oops");
      if (r.ok) setHearts((h) => [...h, Date.now()]);
    }, show3d ? 1900 : 300);
    if (native && settings.haptics) Haptics.impactAsync(r.ok ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Light).catch(() => {});
  };

  const shoot = async () => {
    const uri = await capture.current?.();
    if (!uri) {
      speak("うまく撮れなかったみたい…");
      return;
    }
    setFlash(Date.now());
    sfx("tap");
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

  const answerNotify = async (yes: boolean) => {
    const granted = yes ? await requestPermission().catch(() => false) : false;
    update({ notifyAsked: true, notify: granted });
  };

  const stageFrom = STAGE_DAYS[shownStage];
  const stageTo = STAGE_DAYS[shownStage + 1];
  const stageProgress = stageTo === undefined ? 1 : Math.max(0, Math.min(1, (days - stageFrom) / (stageTo - stageFrom)));
  const nextText = next ? `「${next.label}」まで あと${next.days < 1 ? `${Math.max(1, Math.round(next.days * 24))}時間` : `${Math.ceil(next.days)}日`}` : "";
  const known = (Object.keys(pet.tricks) as Trick[]).filter((k) => (pet.tricks[k as keyof typeof pet.tricks] ?? 0) >= 4);
  const hudOn = !camera && !growShow;
  const need = topNeed(pet);
  const coach = !settings.tutorialDone && !camera && !growShow && !celebrating;

  return (
    <View style={s.root}>
      <Music />
      {/* E2E（.maestro/）が 3D の準備完了・失敗を見分ける目印 */}
      <View style={s.stage} testID={failed3d ? "stage-failed" : worldReady ? "stage-ready" : "stage-loading"}>
        {show3d && model ? (
          // 別の画面を開いている間は 3D を外す（電池の節約。戻ると描き直す）
          focused ? (
            <Safe3D key={retry3d} onError={fail3d}>
              <DogWorld
                model={model}
                ageDays={growing?.phase === "wake" || !pendingGrow ? ageDays(pet) : capToStage(ageDays(pet), shownStage)}
                stage={shownStage}
                personality={pet.personality}
                known={known}
                mood={growing ? "normal" : mood}
                cmd={worldCmd}
                onPet={() => run("pet")}
                onHold={() => setSheet("trick")}
                onError={fail3d}
                outfit={pet.outfit}
                onCapture={onCapture}
                onEvent={onWorldEvent}
                onReady={() => setWorldReady(true)}
                deco={deco}
                view={settings.view}
                coat={coat}
              />
            </Safe3D>
          ) : null
        ) : (
          <View style={s.fail}>
            <Text style={s.failH}>{pet.name}をうまく表示できませんでした</Text>
            <Text style={s.failB}>端末の調子によって、3Dの読み込みに失敗することがあります。{failed3d ? `\n（${failed3d.slice(0, 60)}）` : ""}</Text>
            <Button
              label="もう一度よびだす"
              onPress={() => {
                setFailed3d(null);
                setRetry3d((n) => n + 1);
              }}
              style={{ alignSelf: "stretch", marginTop: 8 }}
            />
          </View>
        )}
        {say && !coach ? (
          <View style={s.bubble} pointerEvents="none">
            <Text style={s.bubbleText}>{say}</Text>
            <View style={s.bubbleTail} />
          </View>
        ) : null}
        <View style={s.hearts} pointerEvents="none">
          {hearts.map((h) => (
            <Heart key={h} onDone={() => setHearts((list) => list.filter((x) => x !== h))} />
          ))}
        </View>
        {flash ? <Flash key={flash} /> : null}

        {hudOn ? (
          <>
            {/* 左上：名前と育ち具合。その下に「ようす」。枠は置かず、文字だけ */}
            <View style={[s.top, { paddingTop: inset.top + 10 }]} pointerEvents="box-none">
              <View style={s.who} pointerEvents="box-none">
                <Text style={[s.name, glow]} numberOfLines={1}>
                  {pet.name}
                </Text>
                <Text style={[s.meta, glow]} numberOfLines={1}>
                  {STAGES[shownStage].label}・うちに来て{together}日目{pet.growthPaused ? "・成長おやすみ中" : ""}
                  {pet.personality && !pendingGrow ? `・${PERSONALITIES[pet.personality].label}` : ""}
                </Text>
                <View style={s.growTrack} accessibilityLabel={nextText || `なかよし度 ${pet.bond}`}>
                  <View style={[s.growFill, { width: `${Math.max(4, stageProgress * 100)}%` }]} />
                </View>
                <Text style={[s.growText, glow]}>{nextText || `なかよし度 ${pet.bond}`}</Text>
                <View style={{ height: 18 }} />
                <StatMeters stats={pet.stats} onPress={() => setNeedsOpen(true)} />
              </View>
              <View style={s.topRight}>
                <Points value={pet.wallet.bones} onPress={() => router.replace("/shop")} />
                <Pressable onPress={() => router.push("/settings")} style={({ pressed }) => [s.menu, pressed && { opacity: 0.5 }]} accessibilityRole="button" accessibilityLabel="せってい" hitSlop={8}>
                  <UiIcon id="menu" size={24} />
                </Pressable>
              </View>
            </View>
            {!camera ? <CustomModelBanner top={inset.top + 60} /> : null}
            {toast ? (
              <View style={[s.toast, { top: inset.top + 12 }]} pointerEvents="none">
                <UiIcon id="bone" size={18} color="#fff" />
                <Text style={s.toastText}>{toast}</Text>
              </View>
            ) : null}

            {/* 下：いちばん足りないもののお知らせ → お世話 → カメラ */}
            {!tray ? (
              <View style={s.bottom} pointerEvents="box-none">
                {need ? (
                  <Pressable onPress={() => run(need.action)} style={({ pressed }) => [s.need, pressed && { opacity: 0.7 }]} accessibilityRole="button" accessibilityLabel={`${need.text}。${actionLabel(need.action)}をする`}>
                    <View style={[s.needDot, { backgroundColor: C[need.stat] }]} />
                    <Text style={s.needText}>{need.text}</Text>
                    <Text style={s.needAct}>{actionLabel(need.action)} ›</Text>
                  </Pressable>
                ) : null}
                <View style={s.bottomRow} pointerEvents="box-none">
                  <View style={[s.side, { alignItems: "flex-start" }]}>{show3d ? <RailButton icon="view" label="見え方" active={viewOpen} onPress={() => setViewOpen((v) => !v)} /> : null}</View>
                  <Pressable onPress={() => { sfx("tap"); setTray(true); }} style={({ pressed }) => [s.careBtn, pressed && { opacity: 0.85 }]} accessibilityRole="button" accessibilityLabel="お世話をひらく">
                    <Text style={s.careBtnText}>お世話</Text>
                  </Pressable>
                  <View style={s.side}>{show3d ? <RailButton icon="camera" label="撮る" onPress={() => setCamera(true)} /> : null}</View>
                </View>
              </View>
            ) : null}
          </>
        ) : null}

        {viewOpen && hudOn && !tray && show3d ? <ViewPanel view={settings.view} onChange={(v) => update({ view: v })} onClose={() => setViewOpen(false)} /> : null}

        {/* お世話の道具。犬が見えたまま、続けてお世話できる */}
        {tray && hudOn ? (
          <View style={s.tray}>
            <View style={s.trayHead}>
              <Text style={s.trayTitle}>お世話</Text>
              <Pressable onPress={() => setTray(false)} hitSlop={12} accessibilityRole="button" accessibilityLabel="お世話をとじる">
                <Text style={s.trayClose}>とじる</Text>
              </Pressable>
            </View>
            <View style={s.trayGrid}>
              {ACTIONS.map((a) => (
                <CareButton key={a.id} id={a.id} label={a.label} badge={a.id === "treat" ? String(treats) : undefined} onPress={() => run(a.id)} />
              ))}
              <CareButton id="trick" label="しつけ" onPress={() => setSheet("trick")} />
              <CareButton id="outfit" label="きせかえ" onPress={() => setSheet("outfit")} />
            </View>
          </View>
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
        {coach ? <Coach name={pet.name} onDone={() => update({ tutorialDone: true })} /> : null}
      </View>

      {!camera ? (
        <>
          {askNotify && settings.tutorialDone ? (
            <View style={s.ask}>
              <Text style={s.askText}>{pet.name}がおなかをすかせたら、お知らせしますか？（夜は鳴らしません）</Text>
              <View style={s.askRow}>
                <Pressable onPress={() => answerNotify(false)} hitSlop={8} accessibilityRole="button">
                  <Text style={s.askNo}>あとで</Text>
                </Pressable>
                <Pressable onPress={() => answerNotify(true)} hitSlop={8} accessibilityRole="button">
                  <Text style={s.askYes}>お知らせする</Text>
                </Pressable>
              </View>
            </View>
          ) : null}
          <TabBar current="home" />
        </>
      ) : null}

      <TrickSheet pet={pet} days={days} visible={sheet === "trick" && !celebrating} onClose={() => setSheet(null)} onTry={tryTrick} />
      <OutfitSheet pet={pet} visible={sheet === "outfit" && !celebrating} onClose={() => setSheet(null)} onPick={(kind, id) => setPet((p) => ({ ...p, outfit: { ...p.outfit, [kind]: id } }))} />
      <NeedsSheet name={pet.name} stats={pet.stats} visible={needsOpen && !celebrating} onClose={() => setNeedsOpen(false)} onCare={run} />

      <GrowthModal pet={pet} show={growShow} onClose={finishGrow} />

      <Modal visible={!!celebrating && !growShow && !holdCele} transparent animationType="fade" onRequestClose={() => celebrating && setPet((p) => clearCelebration(p, celebrating.id))}>
        <View style={s.modalBack}>
          {celebrating ? (
            <View style={s.modal} accessibilityViewIsModal>
              <Text style={s.modalKicker}>できたこと</Text>
              <Text style={s.modalH}>{celebrating.title}</Text>
              {celeShot ? <Image source={{ uri: celeShot }} style={s.modalImg} resizeMode="cover" /> : <View style={s.modalRule} />}
              <Text style={s.modalB}>{celebrating.text(pet.name)}</Text>
              <Button label="やったね！" style={{ alignSelf: "stretch" }} onPress={() => setPet((p) => clearCelebration(p, celebrating.id))} />
            </View>
          ) : null}
        </View>
      </Modal>
    </View>
  );
}

const actionLabel = (id: ActionId) => ACTIONS.find((a) => a.id === id)?.label ?? (id === "pet" ? "なでる" : id);

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  // 犬のいる部屋。画面いっぱい。角は丸めない
  stage: { flex: 1, overflow: "hidden", backgroundColor: "#F4E6D4" },
  fail: { flex: 1, justifyContent: "center", padding: 32, gap: 6, backgroundColor: C.wall },
  failH: { fontSize: T.h3, fontWeight: "900", color: C.ink },
  failB: { fontSize: T.small, lineHeight: 20, color: C.sub },

  // 上
  top: { position: "absolute", left: 0, right: 0, top: 0, flexDirection: "row", alignItems: "flex-start", paddingHorizontal: 18 },
  who: { flex: 1, gap: 2 },
  name: { fontSize: 28, fontWeight: "900", color: C.ink, letterSpacing: 0.5 },
  meta: { fontSize: T.small - 1, color: C.ink, fontWeight: "700", opacity: 0.8 },
  growTrack: { width: 128, height: 2, backgroundColor: "rgba(59,42,32,0.16)", marginTop: 6 },
  growFill: { height: 2, backgroundColor: C.accentDark },
  growText: { fontSize: T.tiny, fontWeight: "700", color: C.ink, opacity: 0.75, marginTop: 2 },
  topRight: { flexDirection: "row", alignItems: "center", gap: 10 },
  menu: { width: 36, height: 36, alignItems: "center", justifyContent: "center" },
  toast: { position: "absolute", alignSelf: "center", flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: C.ink, borderRadius: R.s, paddingHorizontal: 12, paddingVertical: 7, zIndex: 3 },
  toastText: { fontSize: T.small, fontWeight: "900", color: "#fff" },

  // 下
  bottom: { position: "absolute", left: 0, right: 0, bottom: 14, alignItems: "center", gap: 12 },
  need: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 40, paddingHorizontal: 14, borderRadius: R.m, backgroundColor: "rgba(59,42,32,0.82)" },
  needDot: { width: 7, height: 7, borderRadius: 4 },
  needText: { fontSize: T.small, fontWeight: "800", color: "#fff" },
  needAct: { fontSize: T.small, fontWeight: "900", color: "#FFD3B8", marginLeft: 4 },
  bottomRow: { flexDirection: "row", alignItems: "center", alignSelf: "stretch", paddingHorizontal: 14 },
  side: { flex: 1, alignItems: "flex-end" },
  careBtn: { minWidth: 150, height: 52, borderRadius: R.m, backgroundColor: C.ink, alignItems: "center", justifyContent: "center" },
  careBtnText: { fontSize: 17, fontWeight: "900", color: "#fff", letterSpacing: 3 },

  tray: { position: "absolute", left: 0, right: 0, bottom: 0, backgroundColor: C.bg, borderTopLeftRadius: R.xl, borderTopRightRadius: R.xl, paddingHorizontal: 14, paddingTop: 12, paddingBottom: 6 },
  trayHead: { flexDirection: "row", alignItems: "center", paddingHorizontal: 6, marginBottom: 2 },
  trayTitle: { flex: 1, fontSize: T.small, fontWeight: "900", color: C.sub, letterSpacing: 2 },
  trayClose: { fontSize: T.small + 1, fontWeight: "800", color: C.ink },
  trayGrid: { flexDirection: "row", flexWrap: "wrap" },

  // ふきだしとハート
  hearts: { position: "absolute", left: 0, right: 0, top: "45%", alignItems: "center" },
  bubble: { position: "absolute", top: "33%", alignSelf: "center", maxWidth: "62%", backgroundColor: "#fff", borderRadius: R.l, paddingHorizontal: 14, paddingVertical: 9, zIndex: 2 },
  bubbleText: { fontSize: T.body, fontWeight: "800", color: C.ink, textAlign: "center" },
  bubbleTail: { position: "absolute", bottom: -6, alignSelf: "center", width: 12, height: 12, backgroundColor: "#fff", transform: [{ rotate: "45deg" }] },

  // お知らせの確認（タブの上に細く）
  ask: { paddingHorizontal: 18, paddingVertical: 10, gap: 6, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: HAIR, backgroundColor: C.bg },
  askText: { fontSize: T.small, lineHeight: 19, color: C.ink, fontWeight: "700" },
  askRow: { flexDirection: "row", justifyContent: "flex-end", gap: 22 },
  askNo: { fontSize: T.small + 1, fontWeight: "800", color: C.sub },
  askYes: { fontSize: T.small + 1, fontWeight: "900", color: C.accentDark },

  // お祝い
  modalBack: { flex: 1, backgroundColor: C.scrim, alignItems: "center", justifyContent: "center", padding: 24 },
  modal: { backgroundColor: C.bg, borderRadius: R.xl, padding: 24, alignItems: "center", gap: 10, width: "100%", maxWidth: 400 },
  modalKicker: { fontSize: 12, fontWeight: "900", color: C.accentDark, letterSpacing: 3 },
  modalH: { fontSize: 23, fontWeight: "900", color: C.ink, textAlign: "center" },
  modalImg: { width: "100%", aspectRatio: 4 / 3, borderRadius: R.m, backgroundColor: C.wall },
  modalRule: { width: 40, height: 2, backgroundColor: C.accent, marginVertical: 4 },
  modalB: { fontSize: 15, lineHeight: 24, color: C.ink, textAlign: "center" },
});
