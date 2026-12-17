import type { DogTraits, Mood, Pet, Stage, Stats } from "./types";

const HOUR = 3600_000;
const DAY = 24 * HOUR;
const clamp = (n: number) => Math.max(0, Math.min(100, n));

export const STAGES: { label: string; fromDay: number }[] = [
  { label: "あかちゃん", fromDay: 0 },
  { label: "子犬", fromDay: 2 },
  { label: "やんちゃ期", fromDay: 7 },
  { label: "おとな", fromDay: 21 },
];

/** 現在時刻（開発用の時間スキップを含む） */
export const nowFor = (pet: Pet) => Date.now() + pet.timeOffset;

export function ageDays(pet: Pet, now = nowFor(pet)) {
  if (pet.growthPaused && pet.pausedAge != null) return pet.pausedAge;
  return Math.max(0, (now - pet.bornAt) / DAY);
}

export function stageFor(days: number): Stage {
  let s: Stage = 0;
  STAGES.forEach((st, i) => {
    if (days >= st.fromDay) s = i as Stage;
  });
  return s;
}

const isNight = (t: number) => {
  const h = new Date(t).getHours();
  return h >= 22 || h < 7;
};

export function createPet(name: string, traits: DogTraits, photo: string | null, dogId: string | null = null): Pet {
  const now = Date.now();
  return {
    version: 1,
    name,
    dogId,
    seen: [],
    traits,
    photo,
    bornAt: now,
    lastTick: now,
    stats: { hunger: 70, happy: 80, clean: 90, energy: 80 },
    bond: 0,
    sleeping: false,
    growthPaused: false,
    pausedAge: null,
    timeOffset: 0,
    lastWalkAt: 0,
    stage: 0,
    counts: { feed: 0, play: 0, pet: 0, bath: 0, walk: 0 },
    diary: [{ at: now, text: `${name}がうちにやってきた。はじめまして、よろしくね。` }],
  };
}

/**
 * 経過時間ぶんステータスを進める。
 * 思い出の子を扱うアプリなので、放置しても死んだり家出したりはしない（最低値で止まり、さみしがるだけ）。
 */
export function tick(pet: Pet, now = nowFor(pet)): Pet {
  const hours = Math.min(48, Math.max(0, (now - pet.lastTick) / HOUR));
  if (hours < 1 / 60) return pet;
  const s = pet.stats;
  const sleeping = pet.sleeping || isNight(now);
  const stats: Stats = {
    hunger: clamp(s.hunger - 6 * hours * (sleeping ? 0.4 : 1)),
    happy: clamp(s.happy - 4 * hours * (sleeping ? 0.3 : 1)),
    clean: clamp(s.clean - 2 * hours),
    energy: clamp(s.energy + (sleeping ? 25 : -3) * hours),
  };
  let next: Pet = { ...pet, stats, lastTick: now, sleeping: pet.sleeping && stats.energy < 100 };
  if (next.sleeping === false && pet.sleeping) next = log(next, now, `${pet.name}がおひるねから起きた。のびーっ。`);

  // 成長チェック
  const stage = stageFor(ageDays(next, now));
  if (stage > next.stage) {
    next = log({ ...next, stage }, now, `${pet.name}が「${STAGES[stage].label}」になった！ 少し大きくなったね。`);
  }
  return next;
}

export function moodOf(pet: Pet, now = nowFor(pet)): Mood {
  const { hunger, happy, clean, energy } = pet.stats;
  if (pet.sleeping) return "sleeping";
  if (energy < 20 || isNight(now)) return "sleepy";
  if (hunger < 25 || happy < 25 || clean < 15) return "sad";
  if (happy > 70 && hunger > 45) return "happy";
  return "normal";
}

function log(pet: Pet, at: number, text: string): Pet {
  return { ...pet, diary: [{ at, text }, ...pet.diary].slice(0, 300) };
}

export type ActionId = "feed" | "play" | "pet" | "bath" | "walk" | "sleep";
export type ActionResult = { pet: Pet; say: string; ok: boolean };

const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];

const WALK_FINDS = [
  "公園でちょうちょを追いかけた",
  "となりの家の猫とにらめっこした",
  "落ち葉の山にダイブした",
  "知らない犬とおしりのにおいをかぎあった",
  "水たまりをじっと見つめていた",
  "小さな花のにおいをかいでくしゃみをした",
];

export function act(pet: Pet, id: ActionId): ActionResult {
  const now = nowFor(pet);
  const p = tick(pet, now);
  const s = { ...p.stats };
  const n = p.name;
  const counts = { ...p.counts };
  const done = (next: Partial<Pet>, say: string, bond = 0): ActionResult => ({
    pet: { ...p, ...next, stats: s, counts, bond: p.bond + bond },
    say,
    ok: true,
  });
  const no = (say: string): ActionResult => ({ pet: p, say, ok: false });

  if (p.sleeping && id !== "pet") return no(`${n}はすやすや眠っている…`);

  switch (id) {
    case "feed":
      if (s.hunger > 90) return no("おなかいっぱいだよ〜");
      s.hunger = clamp(s.hunger + 35);
      s.happy = clamp(s.happy + 3);
      counts.feed++;
      return done({}, pick(["おいしい〜！", "もぐもぐ…", "おかわりある？", "ごちそうさま！"]), 1);
    case "play":
      if (s.energy < 15) return no("もうへとへと…ねむいよ");
      s.happy = clamp(s.happy + 25);
      s.energy = clamp(s.energy - 15);
      s.hunger = clamp(s.hunger - 8);
      counts.play++;
      return done({}, pick(["ボール！ボール！", "もっかい！", "たのしい〜！", "つかまえた！"]), 3);
    case "pet":
      if (p.sleeping) return done({ sleeping: false }, "ふぁ…おはよ", 0);
      s.happy = clamp(s.happy + 4);
      counts.pet++;
      return done({}, pick(["くぅ〜ん", "えへへ", "そこそこ！", "しっぽ ぶんぶん", "すき！"]), 1);
    case "bath": {
      if (s.clean > 92) return no("もうぴかぴかだよ！");
      s.clean = 100;
      s.happy = clamp(s.happy - 5);
      counts.bath++;
      return done({}, pick(["ぶるぶるぶる〜！", "おふろ…にがて…", "いいにおいになった？"]), 1);
    }
    case "walk": {
      if (s.energy < 25) return no("ちょっとつかれた…あとでね");
      const firstToday = new Date(p.lastWalkAt).toDateString() !== new Date(now).toDateString();
      s.happy = clamp(s.happy + 30);
      s.energy = clamp(s.energy - 25);
      s.hunger = clamp(s.hunger - 12);
      s.clean = clamp(s.clean - 10);
      counts.walk++;
      const find = pick(WALK_FINDS);
      const r = done({ lastWalkAt: now }, `さんぽ たのしかった！`, firstToday ? 8 : 4);
      return { ...r, pet: log(r.pet, now, `おさんぽで${find}。`), say: `${find}よ！` };
    }
    case "sleep":
      if (s.energy > 85) return no("まだあそびたい！");
      return done({ sleeping: true }, "おやすみなさい…", 1);
  }
}

/** 呼びかけのセリフ（気分別） */
export function idleLine(pet: Pet, mood: Mood) {
  const n = pet.name;
  const { hunger, clean } = pet.stats;
  if (mood === "sleeping") return "すぴー…すぴー…";
  if (mood === "sleepy") return pick(["ふわぁ…ねむい", "ねんねする…？"]);
  if (hunger < 25) return "おなかすいたよ〜";
  if (clean < 15) return "なんだかかゆい…";
  if (mood === "sad") return pick(["さみしかったよ", "あそんでほしいな…"]);
  if (mood === "happy") return pick(["だいすき！", "きょうもいい日！", `${n}だよ！`, "わんっ！"]);
  return pick(["わん", "なにしてあそぶ？", "くんくん"]);
}

/** 写真をアルバムに入れる */
export function markSeen(pet: Pet, key: string): Pet {
  const seen = pet.seen ?? [];
  return seen.includes(key) ? pet : { ...pet, seen: [...seen, key] };
}

/** 開発用：時間を進める */
export function skipTime(pet: Pet, hours: number): Pet {
  const p = { ...pet, timeOffset: pet.timeOffset + hours * HOUR };
  return tick(p);
}

export function setGrowthPaused(pet: Pet, paused: boolean): Pet {
  if (paused) return { ...pet, growthPaused: true, pausedAge: ageDays(pet) };
  // 再開時は止めていた期間ぶん誕生日をずらす
  const now = nowFor(pet);
  const age = pet.pausedAge ?? ageDays(pet);
  return { ...pet, growthPaused: false, pausedAge: null, bornAt: now - age * DAY };
}
