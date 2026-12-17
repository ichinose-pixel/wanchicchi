import { Platform } from "react-native";
import { planReminders } from "./reminders";
import type { Pet } from "./types";

// ここから端末の通知（ウェブ版では何もしない）
type N = typeof import("expo-notifications");
let mod: N | null = null;
const load = async (): Promise<N | null> => {
  if (Platform.OS === "web") return null;
  if (!mod) {
    mod = await import("expo-notifications");
    mod.setNotificationHandler({
      // アプリを開いているときは出さない
      handleNotification: async () => ({ shouldShowBanner: false, shouldShowList: false, shouldPlaySound: false, shouldSetBadge: false }),
    });
    if (Platform.OS === "android") {
      await mod.setNotificationChannelAsync("care", {
        name: "お世話のお知らせ",
        importance: mod.AndroidImportance.DEFAULT,
      });
    }
  }
  return mod;
};

/** 通知の許可をたずねる。許可されたら true */
export async function requestPermission(): Promise<boolean> {
  const N = await load();
  if (!N) return false;
  const cur = await N.getPermissionsAsync();
  if (cur.granted) return true;
  if (!cur.canAskAgain) return false;
  const res = await N.requestPermissionsAsync();
  return res.granted;
}

export async function cancelReminders() {
  const N = await load();
  if (!N) return;
  await N.cancelAllScheduledNotificationsAsync();
}

export async function scheduleReminders(pet: Pet, now = Date.now()) {
  const N = await load();
  if (!N) return;
  await N.cancelAllScheduledNotificationsAsync();
  const perm = await N.getPermissionsAsync();
  if (!perm.granted) return;
  for (const r of planReminders(pet, now)) {
    await N.scheduleNotificationAsync({
      identifier: r.id,
      content: { title: r.title, body: r.body },
      trigger: { type: N.SchedulableTriggerInputTypes.DATE, date: r.at, channelId: "care" },
    });
  }
}
