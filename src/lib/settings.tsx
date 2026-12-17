import AsyncStorage from "@react-native-async-storage/async-storage";
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";

const KEY = "wanchicchi/settings/v1";

export type Settings = {
  /** お世話のお知らせ（通知） */
  notify: boolean;
  /** 通知を使うか、一度たずねたか */
  notifyAsked: boolean;
  /** 振動 */
  haptics: boolean;
  /** 使い方の案内を見たか */
  tutorialDone: boolean;
};

export const DEFAULT_SETTINGS: Settings = { notify: false, notifyAsked: false, haptics: true, tutorialDone: false };

type Ctx = { ready: boolean; settings: Settings; update: (patch: Partial<Settings>) => void };

const SettingsContext = createContext<Ctx>({ ready: false, settings: DEFAULT_SETTINGS, update: () => {} });

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((raw) => raw && setSettings({ ...DEFAULT_SETTINGS, ...JSON.parse(raw) }))
      .catch((e) => console.warn("settings load failed", e))
      .finally(() => setReady(true));
  }, []);

  const update = useCallback((patch: Partial<Settings>) => {
    setSettings((cur) => {
      const next = { ...cur, ...patch };
      AsyncStorage.setItem(KEY, JSON.stringify(next)).catch((e) => console.warn("settings save failed", e));
      return next;
    });
  }, []);

  return <SettingsContext.Provider value={{ ready, settings, update }}>{children}</SettingsContext.Provider>;
}

export const useSettings = () => useContext(SettingsContext);

export async function clearSettings() {
  await AsyncStorage.removeItem(KEY);
}
