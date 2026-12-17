import { Redirect, router } from "expo-router";
import { useEffect, useState } from "react";
import { Alert, Image, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Puppy } from "../components/Puppy";
import { moodOf, STAGES } from "../lib/game";
import { MILESTONES } from "../lib/milestones";
import { usePet } from "../lib/store";
import { C } from "../lib/theme";
import { deletePhoto, loadPhotos, type Photo } from "../lib/photos";
import { SOUVENIRS } from "../lib/souvenirs";
import { allShots, GROUP_LABEL, hasPhotos, SHOT_LABEL, type Group } from "../media/catalog";

const fmt = (t: number) => {
  const d = new Date(t);
  return `${d.getMonth() + 1}/${d.getDate()} ${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")}`;
};

export default function Album() {
  const { ready, pet } = usePet();
  const [diaryAll, setDiaryAll] = useState(false);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [big, setBig] = useState<Photo | null>(null);
  useEffect(() => {
    loadPhotos().then(setPhotos).catch(() => {});
  }, []);
  const remove = (p: Photo) => {
    const go = () => deletePhoto(p.id).then((list) => (setPhotos(list), setBig(null)));
    if (Platform.OS === "web") {
      if (globalThis.confirm?.("この写真を消しますか？") ?? true) go();
    } else Alert.alert("この写真を消しますか？", "", [{ text: "やめる", style: "cancel" }, { text: "消す", style: "destructive", onPress: go }]);
  };
  if (!ready) return null;
  if (!pet) return <Redirect href="/" />;

  const c = pet.counts;
  const photo = hasPhotos(pet.dogId);
  const shots = photo ? allShots(pet.dogId!) : [];
  const seen = new Set(pet.seen);
  const got = new Set(pet.milestones);
  const figures: [string, number][] = [
    ["おさんぽ", c.walk],
    ["ごはん", c.feed],
    ["なでた", c.pet],
    ["あそんだ", c.play],
    ["会えた日", pet.visits.total],
  ];

  return (
    <SafeAreaView style={s.root}>
      <ScrollView contentContainerStyle={s.scroll}>
        <Pressable onPress={() => router.back()} accessibilityRole="button" style={s.back}>
          <Text style={s.backText}>‹ {pet.name}のところへ</Text>
        </Pressable>
        <Text style={s.h1}>{pet.name}のアルバム</Text>

        <Text style={s.h2}>撮った写真 {photos.length ? `（${photos.length}枚）` : ""}</Text>
        {photos.length ? (
          <View style={s.grid}>
            {photos.map((p) => (
              <Pressable key={p.id} style={s.cell} onPress={() => setBig(p)} accessibilityRole="button" accessibilityLabel={`${fmt(p.at)}の写真`}>
                <View style={[s.cellImg, { aspectRatio: 1 }]}>
                  <Image source={{ uri: p.uri }} style={s.cellPhoto} resizeMode="cover" />
                </View>
                <Text style={s.cellText}>{fmt(p.at)}</Text>
              </Pressable>
            ))}
          </View>
        ) : (
          <Text style={s.rowB}>3Dの画面の左下のボタンで、{pet.name}の写真が撮れます。</Text>
        )}

        {photo ? (
          <View style={{ gap: 8 }}>
            <Text style={s.h2}>
              写真 {shots.filter((x) => seen.has(x.key)).length} / {shots.length}
            </Text>
            <View style={s.grid}>
              {shots.map((x) => {
                const [g, sc] = x.key.split("/");
                const open = seen.has(x.key);
                return (
                  <View key={x.key} style={s.cell}>
                    <View style={[s.cellImg, !open && s.locked]}>
                      {open ? <Image source={x.source} style={s.cellPhoto} resizeMode="cover" /> : <Text style={s.lockedText}>？</Text>}
                    </View>
                    <Text style={s.cellText} numberOfLines={1}>
                      {open ? `${GROUP_LABEL[g as Group]}・${SHOT_LABEL[sc] ?? sc}` : "まだ見ていない"}
                    </Text>
                  </View>
                );
              })}
            </View>
          </View>
        ) : (
          <View style={s.compare}>
            {pet.photo ? (
              <View style={s.side}>
                <Image source={{ uri: pet.photo }} style={s.photo} />
                <Text style={s.caption}>思い出の写真</Text>
              </View>
            ) : null}
            <View style={[s.side, s.stage]}>
              <Puppy traits={pet.traits} stage={pet.stage} mood={moodOf(pet)} size={pet.photo ? 150 : 200} uid="album" />
              <Text style={s.caption}>いまの{pet.name}（{STAGES[pet.stage].label}）</Text>
            </View>
          </View>
        )}

        <Text style={s.h2}>
          おみやげ図鑑 {SOUVENIRS.filter((x) => pet.souvenirs[x.id]).length} / {SOUVENIRS.length}
        </Text>
        <View style={s.grid}>
          {SOUVENIRS.map((x) => {
            const n = pet.souvenirs[x.id] ?? 0;
            return (
              <View key={x.id} style={[s.souv, !n && s.locked]}>
                <Text style={[s.souvH, !n && { color: "#B9A48F" }]} numberOfLines={2}>
                  {n ? x.label : "？？？"}
                </Text>
                <Text style={s.souvB} numberOfLines={3}>
                  {n ? `${x.text}（${n}回）` : x.months ? `${x.months.join("・")}月に見つかるかも` : x.hours ? `${x.hours[0]}時〜${x.hours[1]}時ごろ` : x.rare ? "めったに見つからない" : "おさんぽで見つかる"}
                </Text>
              </View>
            );
          })}
        </View>

        <View style={s.figures}>
          {figures.map(([l, n]) => (
            <View key={l} style={s.fig}>
              <Text style={s.figN}>{n}</Text>
              <Text style={s.figL}>{l}</Text>
            </View>
          ))}
        </View>

        <Text style={s.h2}>にっき</Text>
        <View style={s.card}>
          {(diaryAll ? pet.diary : pet.diary.slice(0, 20)).map((e, i) => (
            <View key={`${e.at}-${i}`} style={[s.entry, i > 0 && s.entryLine]}>
              <Text style={s.entryAt}>{fmt(e.at)}</Text>
              <Text style={s.entryText}>{e.text}</Text>
            </View>
          ))}
          {!diaryAll && pet.diary.length > 20 ? (
            <Pressable onPress={() => setDiaryAll(true)} accessibilityRole="button" style={[s.entryLine, { minHeight: 48, alignItems: "center", justifyContent: "center" }]}>
              <Text style={[s.rowH, { color: C.accent }]}>もっと見る（あと{pet.diary.length - 20}件）</Text>
            </Pressable>
          ) : null}
        </View>

        <Text style={s.h2}>
          できたこと {got.size} / {MILESTONES.length}
        </Text>
        <View style={s.card}>
          {MILESTONES.map((m, i) => {
            const ok = got.has(m.id);
            return (
              <View key={m.id} style={[s.ms, i > 0 && s.entryLine]}>
                <View style={[s.medal, ok && s.medalOn]}>
                  <Text style={[s.medalText, ok && { color: "#fff" }]}>{ok ? "★" : "・"}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[s.rowH, !ok && { color: C.sub }]}>{ok ? m.title : "？？？"}</Text>
                  <Text style={s.rowB}>{ok ? m.text(pet.name) : `ヒント：${m.hint}`}</Text>
                </View>
              </View>
            );
          })}
        </View>
      </ScrollView>
      {big ? (
        <Pressable style={s.viewer} onPress={() => setBig(null)} accessibilityRole="button" accessibilityLabel="とじる">
          <Image source={{ uri: big.uri }} style={s.viewerImg} resizeMode="contain" />
          <View style={s.viewerBar}>
            <Text style={s.viewerText}>{fmt(big.at)}</Text>
            <Pressable onPress={() => remove(big)} hitSlop={10} accessibilityRole="button">
              <Text style={[s.viewerText, { color: "#FFB4A8" }]}>消す</Text>
            </Pressable>
          </View>
        </Pressable>
      ) : null}
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  scroll: { padding: 20, paddingBottom: 48, gap: 14, maxWidth: 560, width: "100%", alignSelf: "center" },
  back: { minHeight: 44, justifyContent: "center", alignSelf: "flex-start" },
  backText: { fontSize: 16, color: C.sub, fontWeight: "700" },
  h1: { fontSize: 30, fontWeight: "900", color: C.ink },
  h2: { fontSize: 18, fontWeight: "900", color: C.ink, marginTop: 8 },
  compare: { flexDirection: "row", gap: 12 },
  side: { flex: 1, alignItems: "center", gap: 6 },
  stage: { backgroundColor: C.wall, borderRadius: 20, paddingVertical: 8, justifyContent: "flex-end" },
  photo: { width: "100%", aspectRatio: 1, borderRadius: 20 },
  caption: { fontSize: 13, fontWeight: "700", color: C.sub, textAlign: "center" },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  cell: { width: "31.5%", gap: 4 },
  cellImg: { width: "100%", aspectRatio: 3 / 4, borderRadius: 14, overflow: "hidden", backgroundColor: "#EFE2D2" },
  cellPhoto: { position: "absolute", top: 0, left: 0, width: "100%", height: "100%" },
  locked: { backgroundColor: "#EFE2D2", alignItems: "center", justifyContent: "center" },
  lockedText: { fontSize: 24, fontWeight: "900", color: "#CDB8A4" },
  cellText: { fontSize: 13, color: C.sub, fontWeight: "700" },
  figures: { flexDirection: "row", gap: 6 },
  fig: { flex: 1, backgroundColor: "#fff", borderRadius: 16, paddingVertical: 12, alignItems: "center" },
  figN: { fontSize: 24, fontWeight: "900", color: C.accent },
  figL: { fontSize: 12, fontWeight: "700", color: C.sub },
  card: { backgroundColor: "#fff", borderRadius: 20, padding: 16 },
  entry: { paddingVertical: 10, gap: 2 },
  entryLine: { borderTopWidth: 1, borderTopColor: C.line },
  entryAt: { fontSize: 13, color: C.sub, fontWeight: "700" },
  entryText: { fontSize: 16, color: C.ink, lineHeight: 24 },
  ms: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 10 },
  medal: { width: 36, height: 36, borderRadius: 18, backgroundColor: "#F4E6D6", alignItems: "center", justifyContent: "center" },
  medalOn: { backgroundColor: "#FFB547" },
  medalText: { fontSize: 18, fontWeight: "900", color: "#CDB8A4" },
  rowH: { fontSize: 16, fontWeight: "800", color: C.ink },
  rowB: { fontSize: 14, color: C.sub, marginTop: 2 },
  souv: { width: "31.5%", minHeight: 96, backgroundColor: "#fff", borderRadius: 14, padding: 10, gap: 4 },
  souvH: { fontSize: 14, fontWeight: "900", color: C.ink },
  souvB: { fontSize: 11, color: C.sub, lineHeight: 15 },
  viewer: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(20,14,10,0.92)", justifyContent: "center", padding: 12 },
  viewerImg: { width: "100%", height: "80%" },
  viewerBar: { flexDirection: "row", justifyContent: "space-between", paddingHorizontal: 8, marginTop: 12 },
  viewerText: { color: "#fff", fontSize: 16, fontWeight: "800" },
});
