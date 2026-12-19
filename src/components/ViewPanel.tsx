import { Pressable, StyleSheet, Text, View } from "react-native";
import { C, R } from "../lib/theme";
import { DEFAULT_VIEW, tiltStep, ZOOM_MAX, ZOOM_MIN, zoomStep, type View as CamView } from "../three/view";

/** ホームの「見え方」：ズーム（近く・遠く）と見おろす角度。変えた値は設定に残る */
export function ViewPanel({ view, onChange, onClose }: { view: CamView; onChange: (v: CamView) => void; onClose: () => void }) {
  const isDefault = view.zoom === DEFAULT_VIEW.zoom && view.tilt === DEFAULT_VIEW.tilt;
  return (
    <View style={s.panel} testID="view-panel">
      <Row label="ズーム" minus={{ label: "遠く", disabled: view.zoom >= ZOOM_MAX - 1e-3, on: () => onChange(zoomStep(view, -1)) }} plus={{ label: "近く", disabled: view.zoom <= ZOOM_MIN + 1e-3, on: () => onChange(zoomStep(view, 1)) }} />
      <Row label="見おろす" minus={{ label: "低く", disabled: view.tilt <= 0, on: () => onChange(tiltStep(view, -1)) }} plus={{ label: "高く", disabled: view.tilt >= 1, on: () => onChange(tiltStep(view, 1)) }} />
      <View style={s.foot}>
        <Pressable onPress={() => onChange(DEFAULT_VIEW)} disabled={isDefault} hitSlop={8} accessibilityRole="button" accessibilityLabel="見え方をもとにもどす">
          <Text style={[s.link, isDefault && { opacity: 0.35 }]}>もとにもどす</Text>
        </Pressable>
        <Pressable onPress={onClose} hitSlop={8} accessibilityRole="button" accessibilityLabel="見え方をとじる">
          <Text style={s.link}>とじる</Text>
        </Pressable>
      </View>
    </View>
  );
}

type Btn = { label: string; disabled: boolean; on: () => void };

function Row({ label, minus, plus }: { label: string; minus: Btn; plus: Btn }) {
  return (
    <View style={s.row}>
      <Text style={s.label}>{label}</Text>
      {[minus, plus].map((b) => (
        <Pressable key={b.label} onPress={b.on} disabled={b.disabled} style={({ pressed }) => [s.btn, pressed && { opacity: 0.6 }, b.disabled && { opacity: 0.35 }]} accessibilityRole="button" accessibilityLabel={`${label}：${b.label}`}>
          <Text style={s.btnText}>{b.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  panel: { position: "absolute", left: 14, right: 14, bottom: 104, backgroundColor: "rgba(255,250,243,0.96)", borderRadius: R.l, padding: 14, gap: 10 },
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  label: { flex: 1, fontSize: 14, fontWeight: "900", color: C.ink },
  btn: { minWidth: 72, paddingVertical: 9, paddingHorizontal: 12, borderRadius: R.m, borderWidth: 1.5, borderColor: C.ink, alignItems: "center" },
  btnText: { fontSize: 14, fontWeight: "800", color: C.ink },
  foot: { flexDirection: "row", justifyContent: "space-between", paddingTop: 2 },
  link: { fontSize: 13, fontWeight: "800", color: C.sub },
});
