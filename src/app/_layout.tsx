import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { PetProvider } from "../lib/store";
import { C } from "../lib/theme";

export default function Layout() {
  return (
    <SafeAreaProvider>
      <PetProvider>
        <StatusBar style="dark" />
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.bg } }} />
      </PetProvider>
    </SafeAreaProvider>
  );
}
