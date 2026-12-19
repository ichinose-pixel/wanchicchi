import { useIsFocused } from "expo-router";
import { useEffect, useState } from "react";
import { AppState } from "react-native";
import { setMusicPlaying, setSoundEnabled } from "../lib/sound";
import { useSettings } from "../lib/settings";

/** 画面に置くだけで、設定と画面の状態に合わせて BGM を流す・止める（アプリが裏にいる間は止める） */
export function Music({ playing = true }: { playing?: boolean }) {
  const { ready, settings } = useSettings();
  const focused = useIsFocused();
  const [active, setActive] = useState(AppState.currentState === "active");
  useEffect(() => {
    const sub = AppState.addEventListener("change", (s) => setActive(s === "active"));
    return () => sub.remove();
  }, []);
  useEffect(() => setSoundEnabled(settings.sound), [settings.sound]);
  const on = ready && settings.music && focused && active && playing;
  useEffect(() => {
    setMusicPlaying(on);
    return () => setMusicPlaying(false);
  }, [on]);
  return null;
}
