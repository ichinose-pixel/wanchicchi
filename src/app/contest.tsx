/**
 * フォトコンテスト：今週のお題・自分の作品・ランキング。終わった週の結果発表もここ。
 * ほかの子の作品と票は、いまはサンプル（画面にもそう書く）。
 */
import { Redirect, router } from "expo-router";
import { useEffect, useState } from "react";
import { Image, Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Points } from "../components/Hud";
import Svg, { Path, Rect } from "react-native-svg";
import { UiIcon } from "../components/Icons";
import { BackButton, Button } from "../components/ui";
import { claim, enter, ENTRY_BONES, like, LIKE_BONES, LIKES_PER_DAY, prizeFor, ranking, result, themeFor, weekOf, weekStart, type Entry } from "../lib/contest";
import { dayKey, nowFor } from "../lib/game";
import { loadPhotos, type Photo } from "../lib/photos";
import { usePet } from "../lib/store";
import { C, R, SHADOW, SHADOW_S, T } from "../lib/theme";
import type { Stage } from "../lib/types";
import { pickShot } from "../media/catalog";

const STAGE_OF: Record<Entry["group"], Stage> = { baby: 0, young: 2, adult: 3 };

export default function Contest() {
  const { ready, pet, setPet } = usePet();
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [picking, setPicking] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  useEffect(() => {
    loadPhotos().then(setPhotos).catch(() => {});
  }, []);
  if (!ready) return null;
  if (!pet) return <Redirect href="/" />;

  const now = nowFor(pet);
  const week = weekOf(now);
  const theme = themeFor(week);
  const end = weekStart(week + 1);
  const leftH = Math.max(0, Math.ceil((end - now) / 3600000));
  const left = leftH >= 24 ? `あと${Math.ceil(leftH / 24)}日` : `あと${leftH}時間`;
  const list = ranking(pet, week, now);
  const mine = pet.contest?.week === week ? pet.contest : null;
  const myRank = list.findIndex((e) => e.mine) + 1;
  const likes = pet.contestLikes.day === dayKey(now) ? pet.contestLikes.ids : [];
  const done = result(pet);
  const plain = photos.filter((p) => !p.tag);

  const say = (t: string) => {
    setToast(t);
    setTimeout(() => setToast(null), 2200);
  };
  const choose = (p: Photo) => {
    setPicking(false);
    const r = enter(pet, p);
    setPet(r.pet);
    say(r.got ? `参加しました！ ほね +${r.got}` : "写真を差しかえました");
  };

  return (
    <SafeAreaView style={s.root} edges={["top", "left", "right", "bottom"]}>
      <View style={s.head}>
        <BackButton label="" onPress={() => (router.canGoBack() ? router.back() : router.replace("/play"))} />
        <Text style={s.h1} numberOfLines={1}>
          フォトコンテスト
        </Text>
        <Points value={pet.wallet.bones} />
      </View>
      <ScrollView contentContainerStyle={s.scroll}>
        <View style={s.banner}>
          <Text style={s.kicker}>今週のお題</Text>
          <Text style={s.theme}>{theme.label}</Text>
          <Text style={s.themeText}>{theme.text}</Text>
          <View style={s.bannerRow}>
            <View style={s.chip}>
              <Text style={s.chipText}>しめきり {left}</Text>
            </View>
            <View style={s.chip}>
              <Text style={s.chipText}>1位 ほね{prizeFor(1)}</Text>
            </View>
          </View>
        </View>

        {/* 自分の作品 */}
        <View style={s.mine}>
          {mine ? (
            <>
              <Image source={{ uri: mine.uri }} style={s.mineImg} />
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={s.mineH}>{pet.name}の作品</Text>
                <Text style={s.rank}>いま {myRank}位</Text>
                <Text style={s.small}>{list.find((e) => e.mine)?.votes ?? 0}票・月曜0時に結果発表</Text>
                <Pressable onPress={() => setPicking(true)} style={s.change} accessibilityRole="button" accessibilityLabel="写真を差しかえる">
                  <Text style={s.changeText}>差しかえる</Text>
                </Pressable>
              </View>
            </>
          ) : (
            <View style={{ flex: 1, gap: 8, alignItems: "center" }}>
              <Text style={s.mineH}>{pet.name}の写真で参加しよう</Text>
              <Text style={s.small}>おうちやおでかけ先の「カメラ」で撮った写真から1枚えらびます。参加すると ほね{ENTRY_BONES}。</Text>
              <Button label="写真をえらぶ" style={{ alignSelf: "stretch" }} onPress={() => (plain.length ? setPicking(true) : say("まだ写真がありません。カメラで撮ってみてね"))} />
            </View>
          )}
        </View>

        <View style={s.rankHead}>
          <Text style={s.h2}>ランキング</Text>
          <Text style={s.small}>
            いいね {likes.length}/{LIKES_PER_DAY}（1回 ほね{LIKE_BONES}）
          </Text>
        </View>
        <Text style={s.sample}>※ ほかの子の作品と票数はサンプルです（オンライン投稿は今後対応）</Text>
        {list.map((e, i) => (
          <Row
            key={e.id}
            e={e}
            rank={i + 1}
            liked={likes.includes(e.id)}
            scene={theme.scene}
            onLike={() => {
              const r = like(pet, e.id);
              if (!r.ok) return say(likes.length >= LIKES_PER_DAY ? "今日のいいねは終わり。また明日！" : "もう いいねしたよ");
              setPet(r.pet);
              say(`いいね！ ほね +${r.got}`);
            }}
          />
        ))}
      </ScrollView>

      {toast ? (
        <View style={s.toast} pointerEvents="none">
          <Text style={s.toastText}>{toast}</Text>
        </View>
      ) : null}

      {/* 写真をえらぶ */}
      <Modal visible={picking} transparent animationType="slide" onRequestClose={() => setPicking(false)}>
        <Pressable style={s.back} onPress={() => setPicking(false)}>
          <Pressable style={s.sheet} onPress={() => {}}>
            <Text style={s.h2}>どの写真で参加する？</Text>
            <ScrollView contentContainerStyle={s.pickGrid}>
              {plain.map((p) => (
                <Pressable key={p.id} onPress={() => choose(p)} style={s.pick} accessibilityRole="button" accessibilityLabel="この写真で参加">
                  <Image source={{ uri: p.uri }} style={s.pickImg} />
                </Pressable>
              ))}
            </ScrollView>
            <Button label="やめる" kind="ghost" onPress={() => setPicking(false)} />
          </Pressable>
        </Pressable>
      </Modal>

      {/* 結果発表 */}
      <Modal visible={!!done} transparent animationType="fade">
        <View style={s.back2}>
          {done ? (
            <View style={s.modal}>
              <Text style={s.kicker}>結果発表</Text>
              <Text style={s.theme}>{themeFor(done.week).label}</Text>
              <Trophy />
              <Text style={s.bigRank}>
                {done.rank}位<Text style={s.small}> / {done.of}</Text>
              </Text>
              <View style={s.gotRow}>
                <UiIcon id="bone" size={26} />
                <Text style={s.gotText}>+{done.prize}</Text>
              </View>
              <Button
                label="受けとる"
                style={{ alignSelf: "stretch" }}
                onPress={() => {
                  const r = claim(pet);
                  setPet(r.pet);
                }}
              />
            </View>
          ) : null}
        </View>
      </Modal>
    </SafeAreaView>
  );
}

/** 結果発表のトロフィー */
function Trophy() {
  return (
    <Svg width={96} height={96} viewBox="0 0 96 96">
      <Path d="M22 24 h-10 a12 12 0 0 0 14 16 M74 24 h10 a12 12 0 0 1 -14 16" fill="none" stroke="#FFB627" strokeWidth={6} strokeLinecap="round" />
      <Path d="M24 12 h48 v20 a24 24 0 0 1 -48 0 z" fill="#FFC93C" />
      <Path d="M30 16 v14 a18 18 0 0 0 8 15" fill="none" stroke="#FFF1CF" strokeWidth={4} strokeLinecap="round" />
      <Rect x={42} y={56} width={12} height={14} fill="#FFB627" />
      <Rect x={30} y={70} width={36} height={12} rx={4} fill="#C98A55" />
      <Path d="M48 22 l3 6 6.5 1 -4.8 4.5 1.2 6.5 -5.9 -3.2 -5.9 3.2 1.2 -6.5 -4.8 -4.5 6.5 -1 z" fill="#fff" />
    </Svg>
  );
}

function Row({ e, rank, liked, onLike, scene }: { e: Entry; rank: number; liked: boolean; onLike: () => void; scene: Parameters<typeof pickShot>[2] }) {
  const shot = e.mine ? null : pickShot(e.dog, STAGE_OF[e.group], scene);
  const medal = rank === 1 ? "#FFB627" : rank === 2 ? "#B9C3CF" : rank === 3 ? "#D99A6C" : null;
  return (
    <View style={[s.row, e.mine && s.rowMine]}>
      <View style={[s.rankBadge, medal ? { backgroundColor: medal } : null]}>
        <Text style={[s.rankText, medal ? { color: "#fff" } : null]}>{rank}</Text>
      </View>
      {e.mine && e.uri ? <Image source={{ uri: e.uri }} style={s.thumb} /> : shot ? <Image source={shot.source} style={s.thumb} /> : <View style={s.thumb} />}
      <View style={{ flex: 1 }}>
        <Text style={s.rowH} numberOfLines={1}>
          {e.name}
          {e.mine ? "（うちの子）" : ""}
        </Text>
        <Text style={s.small}>
          {e.owner}・{e.votes}票
        </Text>
      </View>
      {!e.mine ? (
        <Pressable onPress={onLike} disabled={liked} style={[s.like, liked && s.liked]} accessibilityRole="button" accessibilityLabel={`${e.name}にいいね`}>
          <Text style={[s.likeText, liked && { color: "#fff" }]}>♥</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  head: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 16, paddingTop: 6 },
  h1: { flex: 1, fontSize: T.h2, fontWeight: "900", color: C.ink, textAlign: "center" },
  h2: { fontSize: T.h3 + 1, fontWeight: "900", color: C.ink },
  scroll: { padding: 16, paddingBottom: 40, gap: 10, maxWidth: 560, width: "100%", alignSelf: "center" },
  banner: { backgroundColor: C.ink, borderRadius: R.l, padding: 18, gap: 4, ...SHADOW_S },
  kicker: { fontSize: T.tiny + 1, fontWeight: "900", color: C.gold, letterSpacing: 2 },
  theme: { fontSize: T.h1, fontWeight: "900", color: "#fff" },
  themeText: { fontSize: T.small + 1, color: "#F3E4D3" },
  bannerRow: { flexDirection: "row", gap: 8, marginTop: 8 },
  chip: { backgroundColor: "rgba(255,255,255,0.14)", borderRadius: 999, paddingHorizontal: 12, paddingVertical: 4 },
  chipText: { color: "#fff", fontSize: T.small, fontWeight: "800" },
  mine: { flexDirection: "row", gap: 14, backgroundColor: "#fff", borderRadius: R.l, padding: 14, alignItems: "center", ...SHADOW_S },
  mineImg: { width: 96, height: 128, borderRadius: R.m - 4, backgroundColor: C.wall },
  mineH: { fontSize: T.h3, fontWeight: "900", color: C.ink },
  rank: { fontSize: 28, fontWeight: "900", color: C.accent },
  change: { alignSelf: "flex-start", borderRadius: 999, borderWidth: 2, borderColor: C.line, paddingHorizontal: 12, paddingVertical: 4, marginTop: 2 },
  changeText: { fontSize: T.small, fontWeight: "800", color: C.sub },
  rankHead: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", marginTop: 8 },
  sample: { fontSize: T.tiny + 1, color: C.sub },
  small: { fontSize: T.small, color: C.sub, lineHeight: 19 },
  row: { flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: "#fff", borderRadius: R.m, padding: 10, ...SHADOW_S },
  rowMine: { borderWidth: 2, borderColor: C.accent },
  rankBadge: { width: 30, height: 30, borderRadius: 15, backgroundColor: C.bg, alignItems: "center", justifyContent: "center" },
  rankText: { fontSize: T.body, fontWeight: "900", color: C.sub },
  thumb: { width: 52, height: 64, borderRadius: 10, backgroundColor: C.wall },
  rowH: { fontSize: T.body, fontWeight: "900", color: C.ink },
  like: { width: 44, height: 44, borderRadius: 22, borderWidth: 2, borderColor: C.happy, alignItems: "center", justifyContent: "center" },
  liked: { backgroundColor: C.happy },
  likeText: { fontSize: 20, color: C.happy, fontWeight: "900" },
  toast: { position: "absolute", alignSelf: "center", bottom: 40, backgroundColor: C.ink, borderRadius: 999, paddingHorizontal: 18, paddingVertical: 10, ...SHADOW },
  toastText: { color: "#fff", fontWeight: "900", fontSize: T.small + 1 },
  back: { flex: 1, backgroundColor: C.scrim, justifyContent: "flex-end" },
  sheet: { backgroundColor: C.bg, borderTopLeftRadius: 26, borderTopRightRadius: 26, padding: 18, gap: 12, maxHeight: "75%" },
  pickGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  pick: { width: "31.5%", aspectRatio: 3 / 4, borderRadius: 12, overflow: "hidden" },
  pickImg: { width: "100%", height: "100%" },
  back2: { flex: 1, backgroundColor: C.scrim, alignItems: "center", justifyContent: "center", padding: 24 },
  modal: { backgroundColor: C.ink, borderRadius: 28, padding: 24, alignItems: "center", gap: 10, width: "100%", maxWidth: 380, ...SHADOW },
  bigRank: { fontSize: 52, fontWeight: "900", color: "#fff" },
  gotRow: { flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: C.goldSoft, borderRadius: 999, paddingHorizontal: 16, paddingVertical: 6 },
  gotText: { fontSize: T.h2, fontWeight: "900", color: C.ink },
});
