import { useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import { applyJob, downloadModel, failText, jobStatus } from "../lib/generate";
import { usePet } from "../lib/store";

const EVERY = 8000;

/**
 * 写真から作っている3Dモデルの様子を、アプリを開いている間だけ見に行く。
 * できたら GLB を端末に保存して done にする（お知らせは home が出す）。閉じている間はお知らせの予約（reminders.ts）。
 */
export function ModelWatcher() {
  const { pet, setPet } = usePet();
  const c = pet?.custom;
  const waiting = !!c && (c.status === "queued" || c.status === "working");
  const jobId = waiting ? c!.jobId : null;
  const [active, setActive] = useState(AppState.currentState === "active");
  const busy = useRef(false);

  useEffect(() => {
    const sub = AppState.addEventListener("change", (st) => setActive(st === "active"));
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (!jobId || !active) return;
    let alive = true;
    const update = (f: (cm: NonNullable<typeof c>) => NonNullable<typeof c>) =>
      setPet((p) => (p.custom && p.custom.jobId === jobId ? { ...p, custom: f(p.custom) } : p));
    const step = async () => {
      if (busy.current) return;
      busy.current = true;
      try {
        const j = await jobStatus(jobId);
        if (!alive) return;
        update((cm) => applyJob(cm, j));
        if (j.status === "done") {
          const uri = await downloadModel(jobId);
          if (alive) update((cm) => ({ ...cm, status: "done", step: null, uri, error: null, doneAt: Date.now(), seen: false, use: true }));
        }
      } catch (e) {
        // 通信の失敗は次の回にもう一度。受付番号が消えていたら（期限切れなど）失敗にする
        const m = e instanceof Error ? e.message : "";
        if (alive && /not found|期限/.test(m)) update((cm) => ({ ...cm, status: "failed", step: null, error: failText(e) }));
      } finally {
        busy.current = false;
      }
    };
    step();
    const id = setInterval(step, EVERY);
    return () => {
      alive = false;
      clearInterval(id);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jobId, active]);

  return null;
}
