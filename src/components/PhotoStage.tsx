import { useEffect, useRef, useState } from "react";
import { Animated, Easing, Image, Platform, StyleSheet, View, type ImageSourcePropType } from "react-native";
import type { Shot } from "../media/catalog";

const native = Platform.OS !== "web";

/**
 * 写真を「生きている」ように見せる表示部。
 * - 場面が変わるとクロスフェード
 * - ゆっくりしたズーム（ケン・バーンズ）と、呼吸のような微かな伸縮
 */
export function PhotoStage({ shot, children }: { shot: Shot; children?: React.ReactNode }) {
  const [layers, setLayers] = useState<{ cur: Shot; prev: Shot | null }>({ cur: shot, prev: null });
  const fade = useRef(new Animated.Value(1)).current;
  const drift = useRef(new Animated.Value(0)).current;
  const breathe = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (shot.key === layers.cur.key) return;
    setLayers((l) => ({ cur: shot, prev: l.cur }));
    fade.setValue(0);
    Animated.timing(fade, { toValue: 1, duration: 550, easing: Easing.out(Easing.quad), useNativeDriver: native }).start(() =>
      setLayers((l) => ({ ...l, prev: null })),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shot.key]);

  useEffect(() => {
    const loop = (v: Animated.Value, ms: number) =>
      Animated.loop(
        Animated.sequence([
          Animated.timing(v, { toValue: 1, duration: ms, easing: Easing.inOut(Easing.sin), useNativeDriver: native }),
          Animated.timing(v, { toValue: 0, duration: ms, easing: Easing.inOut(Easing.sin), useNativeDriver: native }),
        ]),
      );
    const a = loop(drift, 9000);
    const b = loop(breathe, 1600);
    a.start();
    b.start();
    return () => {
      a.stop();
      b.stop();
    };
  }, [drift, breathe]);

  const scale = Animated.add(
    drift.interpolate({ inputRange: [0, 1], outputRange: [1.02, 1.08] }),
    breathe.interpolate({ inputRange: [0, 1], outputRange: [0, 0.006] }),
  );
  const translateY = drift.interpolate({ inputRange: [0, 1], outputRange: [0, -10] });

  const img = (src: ImageSourcePropType, key: string, opacity?: Animated.AnimatedInterpolation<number> | Animated.Value) => (
    <Animated.View key={key} style={[StyleSheet.absoluteFill, opacity ? { opacity } : null, { transform: [{ scale }, { translateY }] }]}>
      <Image source={src} style={s.img} resizeMode="cover" accessibilityIgnoresInvertColors />
    </Animated.View>
  );

  return (
    <View style={s.frame}>
      {layers.prev && img(layers.prev.source, `p-${layers.prev.key}`)}
      {img(layers.cur.source, `c-${layers.cur.key}`, fade)}
      {children}
    </View>
  );
}

const s = StyleSheet.create({
  frame: { width: "100%", aspectRatio: 3 / 4, borderRadius: 28, overflow: "hidden", backgroundColor: "#E9D8C4" },
  img: { width: "100%", height: "100%" },
});
