import { useEffect, useRef } from "react";
import { AppState } from "react-native";
import { cancelReminders, scheduleReminders } from "../lib/notify";
import { useSettings } from "../lib/settings";
import { usePet } from "../lib/store";

/** アプリを閉じたらお知らせを予約し、開いたら取り消す */
export function Lifecycle() {
  const { pet } = usePet();
  const { settings } = useSettings();
  const latest = useRef({ pet, on: settings.notify });
  latest.current = { pet, on: settings.notify };

  useEffect(() => {
    const sub = AppState.addEventListener("change", (st) => {
      const { pet: p, on } = latest.current;
      const job = st === "active" || !on || !p ? cancelReminders() : st === "background" ? scheduleReminders(p) : null;
      job?.catch((e) => console.warn("reminder failed", e));
    });
    cancelReminders().catch(() => {});
    return () => sub.remove();
  }, []);

  // 設定でオフにしたらすぐ取り消す
  useEffect(() => {
    if (!settings.notify) cancelReminders().catch(() => {});
  }, [settings.notify]);

  return null;
}
