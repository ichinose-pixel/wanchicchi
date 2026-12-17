import { Stack, type ErrorBoundaryProps } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { Lifecycle } from "../components/Lifecycle";
import { Button } from "../components/ui";
import { SettingsProvider } from "../lib/settings";
import { PetProvider } from "../lib/store";
import { C } from "../lib/theme";

export default function Layout() {
  return (
    <SafeAreaProvider>
      <SettingsProvider>
        <PetProvider>
          <Lifecycle />
          <StatusBar style="dark" />
          <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.bg } }} />
        </PetProvider>
      </SettingsProvider>
    </SafeAreaProvider>
  );
}

/** 予期しないエラーのときの画面。データは端末に残っているので、やり直せば続きから遊べる */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  return (
    <SafeAreaProvider>
      <SafeAreaView style={s.root}>
        <ScrollView contentContainerStyle={s.wrap}>
          <Text style={s.h1}>うまく表示できませんでした</Text>
          <Text style={s.body}>ごめんなさい。思い出のデータはこの端末に残っています。もう一度ためしてください。</Text>
          <Button label="もう一度ためす" onPress={retry} />
          {__DEV__ ? (
            <View style={s.dev}>
              <Text style={s.devText}>{String(error?.stack ?? error)}</Text>
            </View>
          ) : null}
        </ScrollView>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  wrap: { padding: 24, gap: 16, flexGrow: 1, justifyContent: "center", maxWidth: 560, width: "100%", alignSelf: "center" },
  h1: { fontSize: 24, fontWeight: "900", color: C.ink },
  body: { fontSize: 16, lineHeight: 25, color: C.ink },
  dev: { backgroundColor: "#fff", borderRadius: 12, padding: 12 },
  devText: { fontSize: 12, color: C.sub },
});
