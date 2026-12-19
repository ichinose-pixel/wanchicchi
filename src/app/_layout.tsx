import { Stack, type ErrorBoundaryProps } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { CrashNotice } from "../components/CrashNotice";
import { Lifecycle } from "../components/Lifecycle";
import { ModelWatcher } from "../components/ModelWatcher";
import { Button } from "../components/ui";
import { SettingsProvider } from "../lib/settings";
import { PetProvider } from "../lib/store";
import { C } from "../lib/theme";
import { describeError, installCrashRecorder } from "../lib/crashLog";

// 落ちた理由を残す（次に開いたときに CrashNotice で見せる）。描画より前に入れる
installCrashRecorder();

export default function Layout() {
  return (
    <SafeAreaProvider>
      <SettingsProvider>
        <PetProvider>
          <Lifecycle />
          <ModelWatcher />
          <CrashNotice />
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
          {/* 原因を送ってもらえるよう、リリース版でも理由を小さく出す */}
          <View style={s.dev}>
            <Text style={s.devText} selectable>
              {__DEV__ ? String(error?.stack ?? error) : describeError(error)}
            </Text>
          </View>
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
