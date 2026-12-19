import { msUntilHungry } from "./game";
import type { Pet } from "./types";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

export type Reminder = { id: string; at: number; title: string; body: string };

/** 夜（21時〜8時）に鳴らさないよう、朝8時にずらす */
export function toDaytime(t: number) {
  const d = new Date(t);
  const h = d.getHours();
  if (h >= 8 && h < 21) return t;
  if (h >= 21) d.setDate(d.getDate() + 1);
  d.setHours(8, 0, 0, 0);
  return d.getTime();
}

const ANNIVERSARIES: [number, string][] = [
  [7, "1週間"],
  [30, "1か月"],
  [100, "100日"],
  [365, "1年"],
];

/**
 * アプリを閉じたときに予約するお知らせ。開くたびに取り消して、閉じるたびに予約し直す。
 * 送りすぎない：最大4件、夜は鳴らさない。
 */
export function planReminders(pet: Pet, now: number): Reminder[] {
  const n = pet.name;
  const out: Reminder[] = [];
  const add = (id: string, at: number, title: string, body: string) => {
    const t = toDaytime(at);
    if (t <= now) return;
    // 近すぎるお知らせは1つにまとめる
    if (out.some((r) => Math.abs(r.at - t) < 2 * HOUR)) return;
    out.push({ id, at: t, title, body });
  };

  // 写真から作っている3Dモデル：アプリを閉じている間は様子を見られないので、できあがるころに知らせる（夜でも鳴らす・ほかより先に）
  const c = pet.custom;
  if (c && (c.status === "queued" || c.status === "working")) {
    out.push({ id: "custom-model", at: Math.max(now + 3 * 60_000, c.requestedAt + 10 * 60_000), title: `${n}の3Dモデルがそろそろできあがります`, body: "アプリを開くと受け取れます" });
  }
  // 記念日の朝
  for (const [days, label] of ANNIVERSARIES) {
    const d = new Date(pet.adoptedAt + (days - 1) * DAY);
    d.setHours(9, 0, 0, 0);
    if (d.getTime() > now && d.getTime() - now < 40 * DAY) {
      add(`anniv-${days}`, d.getTime(), `きょうは${n}がうちに来て${label}！`, "お祝いに会いに行こう");
      break;
    }
  }
  add("hungry", now + Math.max(HOUR, msUntilHungry(pet)), `${n}のおなかがすいてきたみたい`, "ごはんをあげに行こう");
  add("miss", now + DAY, `${n}がまってるよ`, "きょうも顔を見せてあげてね");
  add("long", now + 3 * DAY, `${n}がさみしそうにしています`, "玄関でずっと待っているみたい");
  return out.sort((a, b) => a.at - b.at);
}
