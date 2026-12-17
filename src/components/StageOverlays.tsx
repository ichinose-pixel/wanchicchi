/**
 * 3D の舞台で使う重ね表示：撮影モード、シャッターの光、なでたときのハート。
 */
import { useEffect, useRef } from "react";
import { Animated, Easing, Image, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ActionIcon, UiIcon } from "./Icons";
import { T } from "../lib/theme";

const native = Platform.OS !== "web";

/** 撮影モード：まわりの表示を消して、枠と大きなシャッターだけにする */
export function CameraMode({ top, onShoot, onClose, onAlbum, last }: { top: number; onShoot: () => void; onClose: () => void; onAlbum: () => void; last: string | null }) {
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
export function Flash() {
  const v = useRef(new Animated.Value(0.85)).current;
  useEffect(() => {
    Animated.timing(v, { toValue: 0, duration: 450, useNativeDriver: native }).start();
  }, [v]);
  return <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: "#fff", opacity: v }]} />;
}

export function Heart({ onDone }: { onDone: () => void }) {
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
  heart: { position: "absolute", top: 40 },
});
