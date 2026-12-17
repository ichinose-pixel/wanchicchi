/**
 * 成長の瞬間のお祝い。前の姿と今の姿を並べ、背の高さと（おとなになったら）性格を知らせる。
 */
import { Image, Modal, StyleSheet, Text, View } from "react-native";
import { STAGES } from "../lib/game";
import { PERSONALITIES } from "../lib/personality";
import type { Pet, Stage } from "../lib/types";
import { C } from "../lib/theme";
import { Button } from "./ui";

export type GrowthShow = { from: Stage; to: Stage; before: string | null; after: string | null; cmFrom: number; cmTo: number };

export function GrowthModal({ pet, show, onClose }: { pet: Pet; show: GrowthShow | null; onClose: () => void }) {
  const p = show && show.to >= 3 && pet.personality ? PERSONALITIES[pet.personality] : null;
  return (
    <Modal visible={!!show} transparent animationType="fade" onRequestClose={onClose}>
      <View style={s.back}>
        {show ? (
          <View style={s.card} accessibilityViewIsModal>
            <Text style={s.kicker}>大きくなった！</Text>
            <Text style={s.h}>
              {pet.name}が「{STAGES[show.to].label}」になった
            </Text>
            {show.before && show.after ? (
              <View style={s.pair}>
                <View style={s.side}>
                  <Image source={{ uri: show.before }} style={s.img} resizeMode="cover" />
                  <Text style={s.cap}>{STAGES[show.from].label}</Text>
                </View>
                <Text style={s.arrow}>→</Text>
                <View style={s.side}>
                  <Image source={{ uri: show.after }} style={s.img} resizeMode="cover" />
                  <Text style={s.cap}>{STAGES[show.to].label}</Text>
                </View>
              </View>
            ) : null}
            <Text style={s.b}>
              背の高さ {show.cmFrom}cm → <Text style={{ fontWeight: "900", color: C.accent }}>{show.cmTo}cm</Text>
            </Text>
            {p ? (
              <View style={s.pers}>
                <Text style={s.persK}>{pet.name}の性格</Text>
                <Text style={s.persH}>{p.label}</Text>
                <Text style={s.persB}>{p.text(pet.name)}</Text>
                <Text style={s.persWhy}>（{p.why}）</Text>
              </View>
            ) : (
              <Text style={s.b}>{GROW_TEXT[show.to](pet.name)}</Text>
            )}
            <Text style={s.note}>アルバムの「成長の記録」に入れました</Text>
            <Button label="やったね！" style={{ alignSelf: "stretch" }} onPress={onClose} />
          </View>
        ) : null}
      </View>
    </Modal>
  );
}

const GROW_TEXT: Record<Stage, (n: string) => string> = {
  0: (n) => `${n}、これからよろしくね。`,
  1: (n) => `足どりがしっかりしてきた。${n}はお部屋の探検に夢中。`,
  2: (n) => `元気があり余っている${n}。いたずらにも気をつけて。`,
  3: (n) => `${n}は立派なおとなになりました。`,
};

const s = StyleSheet.create({
  back: { flex: 1, backgroundColor: "rgba(59,42,32,0.5)", alignItems: "center", justifyContent: "center", padding: 20 },
  card: { backgroundColor: "#fff", borderRadius: 28, padding: 20, alignItems: "center", gap: 10, width: "100%", maxWidth: 420 },
  kicker: { fontSize: 13, fontWeight: "900", color: C.accent, letterSpacing: 2 },
  h: { fontSize: 22, fontWeight: "900", color: C.ink, textAlign: "center" },
  pair: { flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "stretch" },
  side: { flex: 1, alignItems: "center", gap: 4 },
  img: { width: "100%", aspectRatio: 3 / 4, borderRadius: 16, backgroundColor: C.wall },
  cap: { fontSize: 13, fontWeight: "800", color: C.sub },
  arrow: { fontSize: 22, fontWeight: "900", color: C.accent },
  b: { fontSize: 15, lineHeight: 23, color: C.ink, textAlign: "center" },
  pers: { alignSelf: "stretch", backgroundColor: "#FFF4E8", borderRadius: 18, padding: 14, alignItems: "center", gap: 4 },
  persK: { fontSize: 12, fontWeight: "900", color: C.sub },
  persH: { fontSize: 24, fontWeight: "900", color: C.accent },
  persB: { fontSize: 14, lineHeight: 21, color: C.ink, textAlign: "center" },
  persWhy: { fontSize: 12, color: C.sub },
  note: { fontSize: 12, color: C.sub },
});
