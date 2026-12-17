import { router } from "expo-router";
import { useState } from "react";
import { Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Puppy } from "../components/Puppy";
import { Button } from "../components/ui";
import { createPet } from "../lib/game";
import { usePet } from "../lib/store";
import { C } from "../lib/theme";
import { DEMO_DOGS, hasPhotos, pickShot, type DemoDog } from "../media/catalog";

/**
 * 子犬をむかえる。試作では、生成済みの子犬たちから選ぶ（撮影・アップロード不要）。
 * 「思い出の子の写真から生成」は後で、この前段に追加する。
 */
export default function Create() {
  const { setPet } = usePet();
  const [dog, setDog] = useState<DemoDog | null>(null);
  const [name, setName] = useState("");

  const welcome = () => {
    if (!dog) return;
    const n = name.trim() || "ちっち";
    setPet(createPet(n, dog.traits, null, dog.id));
    router.replace("/home");
  };

  if (!dog) {
    return (
      <SafeAreaView style={s.root}>
        <ScrollView contentContainerStyle={s.scroll}>
          <Pressable onPress={() => router.back()} accessibilityRole="button" style={s.back}>
            <Text style={s.backText}>‹ もどる</Text>
          </Pressable>
          <Text style={s.h1}>子犬たちに会いに行こう</Text>
          <Text style={s.body}>生後2か月の子たちが、新しい家族を待っています。気になる子をタップしてください。</Text>
          {DEMO_DOGS.map((d) => (
            <Pressable key={d.id} onPress={() => setDog(d)} style={({ pressed }) => [s.card, pressed && { transform: [{ scale: 0.98 }] }]} accessibilityRole="button" accessibilityLabel={`${d.breed}の${d.sex}`}>
              <DogPhoto dog={d} size={110} />
              <View style={s.cardText}>
                <Text style={s.breed}>{d.breed}</Text>
                <Text style={s.sex}>{d.sex}・生後2か月</Text>
                <Text style={s.blurb}>{d.blurb}</Text>
              </View>
            </Pressable>
          ))}
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={s.root}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled">
          <Pressable onPress={() => setDog(null)} accessibilityRole="button" style={s.back}>
            <Text style={s.backText}>‹ ほかの子も見る</Text>
          </Pressable>
          <DogPhoto dog={dog} size="full" />
          <Text style={s.h1}>
            {dog.breed}の{dog.sex}
          </Text>
          <Text style={s.body}>{dog.blurb}</Text>
          <Text style={s.label}>なまえをつけてあげてください</Text>
          <TextInput value={name} onChangeText={setName} placeholder="ちっち" placeholderTextColor="#C2AFA2" style={s.input} maxLength={12} returnKeyType="done" accessibilityLabel="なまえ" onSubmitEditing={welcome} />
          <Button label="この子をむかえる" onPress={welcome} style={{ marginTop: 4 }} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function DogPhoto({ dog, size }: { dog: DemoDog; size: number | "full" }) {
  const shot = hasPhotos(dog.id) ? pickShot(dog.id, 0, "base") : null;
  const box = size === "full" ? { width: "100%" as const, aspectRatio: 3 / 4, borderRadius: 28 } : { width: size, height: size * (4 / 3), borderRadius: 18 };
  if (shot) return <Image source={shot.source} style={[box, { backgroundColor: C.wall }]} resizeMode="cover" />;
  return (
    <View style={[box, { backgroundColor: C.wall, alignItems: "center", justifyContent: "flex-end", overflow: "hidden" }]}>
      <Puppy traits={dog.traits} stage={0} mood="normal" size={size === "full" ? 260 : size} uid={`c-${dog.id}-${size}`} />
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  scroll: { padding: 20, paddingBottom: 48, gap: 14, maxWidth: 560, width: "100%", alignSelf: "center" },
  back: { minHeight: 44, justifyContent: "center", alignSelf: "flex-start" },
  backText: { fontSize: 16, color: C.sub, fontWeight: "700" },
  h1: { fontSize: 30, lineHeight: 36, fontWeight: "900", color: C.ink },
  body: { fontSize: 16, lineHeight: 25, color: C.ink },
  card: { flexDirection: "row", gap: 14, backgroundColor: "#fff", borderRadius: 24, padding: 12, alignItems: "center" },
  cardText: { flex: 1, gap: 2 },
  breed: { fontSize: 20, fontWeight: "900", color: C.ink },
  sex: { fontSize: 14, fontWeight: "700", color: C.accent },
  blurb: { fontSize: 15, lineHeight: 22, color: C.sub, marginTop: 4 },
  label: { fontSize: 15, fontWeight: "800", color: C.ink, marginTop: 4 },
  input: { backgroundColor: "#fff", borderRadius: 14, borderWidth: 2, borderColor: C.line, fontSize: 18, paddingHorizontal: 16, minHeight: 52, color: C.ink },
});
