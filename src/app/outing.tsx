/**
 * おでかけ：行き先を選ぶ。大きくなるほど行ける場所が増える。
 */
import { Redirect, router } from "expo-router";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from "react-native-svg";
import { TabBar } from "../components/Hud";
import { UiIcon } from "../components/Icons";
import { STAGES } from "../lib/game";
import { canGo, PLACES, type Place } from "../lib/places";
import { SOUVENIRS } from "../lib/souvenirs";
import { usePet } from "../lib/store";
import { C, R, SHADOW_S, T } from "../lib/theme";

export default function Outing() {
  const { ready, pet } = usePet();
  if (!ready) return null;
  if (!pet) return <Redirect href="/" />;
  return (
    <SafeAreaView style={s.root} edges={["top", "left", "right"]}>
      <ScrollView contentContainerStyle={s.scroll}>
        <Text style={s.h1}>おでかけ</Text>
        <Text style={s.lead}>
          {pet.name}といっしょに出かけよう。においをかいで、おみやげを見つけてくるよ。いま「{STAGES[pet.stage].label}」。
        </Text>
        {PLACES.map((p) => (
          <PlaceCard key={p.id} place={p} stage={pet.stage} visits={pet.placeVisits[p.id] ?? 0} found={SOUVENIRS.filter((x) => x.places?.includes(p.id) && pet.souvenirs[x.id]).length} total={SOUVENIRS.filter((x) => x.places?.includes(p.id)).length} />
        ))}
        <Text style={s.note}>おでかけから帰ると、おさんぽをしたことになります（ごきげんが上がって、げんきが少し減ります）。</Text>
      </ScrollView>
      <TabBar current="outing" />
    </SafeAreaView>
  );
}

function PlaceCard({ place, stage, visits, found, total }: { place: Place; stage: Parameters<typeof canGo>[0]; visits: number; found: number; total: number }) {
  const can = canGo(stage, place);
  return (
    <Pressable
      disabled={!can.ok}
      onPress={() => router.push({ pathname: "/outside", params: { place: place.id } })}
      style={({ pressed }) => [s.card, pressed && { transform: [{ scale: 0.98 }] }]}
      accessibilityRole="button"
      accessibilityLabel={can.ok ? `${place.label}へでかける` : `${place.label}（${can.why}）`}
    >
      <View style={s.art}>
        <PlaceArt place={place} />
        {!can.ok ? (
          <View style={s.lock}>
            <UiIcon id="lock" size={30} color="#fff" />
          </View>
        ) : null}
      </View>
      <View style={s.body}>
        <View style={s.titleRow}>
          <Text style={s.title}>{place.label}</Text>
          {can.ok ? (
            <View style={s.go}>
              <Text style={s.goText}>でかける</Text>
            </View>
          ) : null}
        </View>
        <Text style={s.text}>{can.ok ? place.text : can.why}</Text>
        {can.ok ? (
          <Text style={s.meta}>
            行った回数 {visits}回・ここだけのおみやげ {found}/{total}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}

/** 行き先の絵（空と地面と、その場所らしいもの） */
function PlaceArt({ place }: { place: Place }) {
  const [sky, ground] = place.colors;
  return (
    <Svg width="100%" height="100%" viewBox="0 0 320 120" preserveAspectRatio="xMidYMid slice">
      <Defs>
        <LinearGradient id={`sky-${place.id}`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={sky} />
          <Stop offset="1" stopColor="#FFFFFF" />
        </LinearGradient>
      </Defs>
      <Rect x={0} y={0} width={320} height={120} fill={`url(#sky-${place.id})`} />
      <Circle cx={268} cy={30} r={14} fill="#FFE27A" />
      {place.id === "beach" ? (
        <>
          <Rect x={0} y={66} width={320} height={22} fill="#5BB4DE" />
          <Path d="M0 70 q20 -6 40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0" stroke="#fff" strokeWidth={3} fill="none" />
          <Path d="M0 86 q80 -8 160 0 t160 0 v34 h-320 z" fill={ground} />
          <Path d="M70 64 l16 -26 l16 26 z" fill="#FF9C85" />
          <Rect x={85} y={62} width={2} height={34} fill="#fff" />
        </>
      ) : (
        <>
          <Path d="M0 78 q80 -14 160 -4 t160 -2 v48 h-320 z" fill={ground} />
          {place.id === "park" ? (
            <>
              <Rect x={58} y={52} width={6} height={30} fill="#8A6142" />
              <Circle cx={61} cy={46} r={18} fill="#6FA65A" />
              <Rect x={226} y={58} width={5} height={24} fill="#8A6142" />
              <Circle cx={228} cy={52} r={14} fill="#86B865" />
              <Path d="M150 120 q20 -30 6 -44" stroke="#D9B98C" strokeWidth={14} fill="none" strokeLinecap="round" />
              <Rect x={102} y={74} width={36} height={4} rx={2} fill="#B07A4E" />
            </>
          ) : (
            <>
              {Array.from({ length: 12 }, (_, i) => (
                <Rect key={i} x={10 + i * 27} y={60} width={4} height={22} fill="#C99B6B" />
              ))}
              <Rect x={0} y={64} width={320} height={3} fill="#D8AE7E" />
              <Rect x={0} y={73} width={320} height={3} fill="#D8AE7E" />
              <Rect x={130} y={88} width={3} height={14} fill="#fff" />
              <Rect x={160} y={88} width={3} height={14} fill="#fff" />
              <Rect x={130} y={90} width={33} height={3} fill="#FF7A59" />
            </>
          )}
        </>
      )}
    </Svg>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  scroll: { padding: 20, paddingBottom: 32, gap: 14, maxWidth: 560, width: "100%", alignSelf: "center" },
  h1: { fontSize: 28, fontWeight: "900", color: C.ink, marginTop: 4 },
  lead: { fontSize: T.body, lineHeight: 23, color: C.ink },
  card: { backgroundColor: "#fff", borderRadius: R.l, overflow: "hidden", ...SHADOW_S },
  art: { height: 110, backgroundColor: C.sky },
  lock: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(59,42,32,0.35)", alignItems: "center", justifyContent: "center" },
  body: { padding: 14, gap: 4 },
  titleRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  title: { fontSize: T.h3 + 1, fontWeight: "900", color: C.ink },
  go: { backgroundColor: C.accent, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 6 },
  goText: { color: "#fff", fontSize: T.small, fontWeight: "900" },
  text: { fontSize: T.small + 1, color: C.sub, lineHeight: 20 },
  meta: { fontSize: T.tiny + 1, color: C.sub, fontWeight: "700", marginTop: 2 },
  note: { fontSize: T.small - 1, color: C.sub, lineHeight: 19 },
});
