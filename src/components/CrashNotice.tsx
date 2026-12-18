import { useState } from "react";
import { Modal, Platform, ScrollView, StyleSheet, Text, View } from "react-native";
import { takeLastCrash, type CrashRecord } from "../lib/crashLog";
import { C, R } from "../lib/theme";
import { Button } from "./ui";

/** 前回アプリが落ちていたら、その理由を一度だけ見せる（スクリーンショットで送ってもらえるように） */
export function CrashNotice() {
  const [records, setRecords] = useState<CrashRecord[]>(() => takeLastCrash());
  if (records.length === 0) return null;
  return (
    <Modal transparent animationType="fade" onRequestClose={() => setRecords([])}>
      <View style={s.back}>
        <View style={s.card} testID="crash-notice">
          <Text style={s.h}>前回、アプリが終了してしまいました</Text>
          <Text style={s.body}>ごめんなさい。直すために、この画面のスクリーンショットを開発者に送ってください。</Text>
          <ScrollView style={s.box}>
            {records.map((r, i) => (
              <Text key={i} style={s.mono} selectable>
                {`${r.kind === "js" ? "JS" : "Native"} ${r.at}\n${r.text}`}
              </Text>
            ))}
          </ScrollView>
          <Button label="とじる" onPress={() => setRecords([])} />
        </View>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  back: { flex: 1, backgroundColor: "rgba(0,0,0,0.4)", justifyContent: "center", padding: 20 },
  card: { backgroundColor: C.bg, borderRadius: R.m, padding: 18, gap: 12, maxHeight: "85%" },
  h: { fontSize: 18, fontWeight: "900", color: C.ink },
  body: { fontSize: 14, lineHeight: 21, color: C.ink },
  box: { backgroundColor: "#fff", borderRadius: R.s, padding: 10, maxHeight: 360 },
  mono: { fontSize: 11, lineHeight: 15, color: C.ink, fontFamily: Platform.select({ ios: "Menlo", default: "monospace" }), marginBottom: 10 },
});
