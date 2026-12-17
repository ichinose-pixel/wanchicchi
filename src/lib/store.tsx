import AsyncStorage from "@react-native-async-storage/async-storage";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { AppState } from "react-native";
import { migrate, tick, visit } from "./game";
import type { Pet } from "./types";

const KEY = "wanchicchi/pet/v1";

type Ctx = {
  ready: boolean;
  pet: Pet | null;
  setPet: (next: Pet | null | ((p: Pet) => Pet)) => void;
};

const PetContext = createContext<Ctx>({ ready: false, pet: null, setPet: () => {} });

export function PetProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [pet, setPetState] = useState<Pet | null>(null);
  const loaded = useRef(false);

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((raw) => {
        if (!raw) return;
        const saved = migrate(JSON.parse(raw));
        if (saved) setPetState(visit(tick(saved)));
        else console.warn("saved pet is unreadable");
      })
      .catch((e) => console.warn("load failed", e))
      .finally(() => {
        loaded.current = true;
        setReady(true);
      });
  }, []);

  // 保存（読み込み完了前に空で上書きしない）
  useEffect(() => {
    if (!loaded.current) return;
    const job = pet ? AsyncStorage.setItem(KEY, JSON.stringify(pet)) : AsyncStorage.removeItem(KEY);
    job.catch((e) => console.warn("save failed", e));
  }, [pet]);

  // 1分ごとに時間経過を反映。アプリに戻ってきたときもすぐ反映する
  useEffect(() => {
    const id = setInterval(() => setPetState((p) => (p ? tick(p) : p)), 60_000);
    const sub = AppState.addEventListener("change", (st) => {
      if (st === "active") setPetState((p) => (p ? visit(tick(p)) : p));
    });
    return () => {
      clearInterval(id);
      sub.remove();
    };
  }, []);

  const setPet = useCallback<Ctx["setPet"]>((next) => {
    setPetState((cur) => (typeof next === "function" ? (cur ? next(cur) : cur) : next));
  }, []);

  return <PetContext.Provider value={{ ready, pet, setPet }}>{children}</PetContext.Provider>;
}

export const usePet = () => useContext(PetContext);
