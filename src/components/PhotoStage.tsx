import { useEffect, useMemo, useRef, useState } from "react";
import { Animated, Easing, Image, Platform, StyleSheet, View, type ImageSourcePropType } from "react-native";
import type { Shot } from "../media/catalog";

const native = Platform.OS !== "web";

/**
 * 写真を「生きている」ように見せる表示部。
 * - 場面が変わるとクロスフェード
 * - ゆっくりしたズーム（ケン・バーンズ）と、呼吸のような微かな伸縮
 */
export function PhotoStage({ shot, children, fill = false }: { shot: Shot; children?: React.ReactNode; fill?: boolean }) {
  const [layers, setLayers] = useState<{ cur: Shot; prev: Shot | null; fade: Animated.Value }>(() => ({
    cur: shot,
    prev: null,
    fade: new Animated.Value(1),
  }));
  const drift = useRef(new Animated.Value(0)).current;
  const breathe = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (shot.key === layers.cur.key) return;
    // 場面ごとに新しいフェード値を作る（途中で中断されても前の値に引きずられない）
    const fade = new Animated.Value(0);
    setLayers((l) => ({ cur: shot, prev: l.cur, fade }));
    const anim = Animated.timing(fade, { toValue: 1, duration: 550, easing: Easing.out(Easing.quad), useNativeDriver: native });
    anim.start(() => {
      fade.setValue(1);
      setLayers((l) => (l.fade === fade ? { ...l, prev: null } : l));
    });
    return () => anim.stop();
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

  const { scale, translateY } = useMemo(
    () => ({
      scale: Animated.add(
        drift.interpolate({ inputRange: [0, 1], outputRange: [1.02, 1.08] }),
        breathe.interpolate({ inputRange: [0, 1], outputRange: [0, 0.006] }),
      ),
      translateY: drift.interpolate({ inputRange: [0, 1], outputRange: [0, -10] }),
    }),
    [drift, breathe],
  );

  const img = (src: ImageSourcePropType, key: string, opacity?: Animated.AnimatedInterpolation<number> | Animated.Value) => (
    <Animated.View key={key} style={[StyleSheet.absoluteFill, opacity ? { opacity } : null, { transform: [{ scale }, { translateY }] }]}>
      <Image source={src} style={s.img} resizeMode="cover" accessibilityIgnoresInvertColors />
    </Animated.View>
  );

  return (
    <View style={fill ? s.fill : s.frame}>
      {layers.prev && img(layers.prev.source, `p-${layers.prev.key}`)}
      {img(layers.cur.source, `c-${layers.cur.key}`, layers.fade)}
      {children}
    </View>
  );
}

const s = StyleSheet.create({
  frame: { width: "100%", aspectRatio: 3 / 4, borderRadius: 28, overflow: "hidden", backgroundColor: "#E9D8C4" },
  fill: { flex: 1, overflow: "hidden", backgroundColor: "#E9D8C4" },
  img: { width: "100%", height: "100%" },
});
