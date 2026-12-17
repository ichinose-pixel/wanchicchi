import { dayNumber, MILESTONES } from "./milestones";
import { findSouvenir, type Souvenir } from "./souvenirs";
import { decidePersonality, PERSONALITIES } from "./personality";
import { heightCm, STAGE_DAYS } from "../three/growth";
import type { DogTraits, Mood, Pet, Stage, Stats } from "./types";

const HOUR = 3600_000;
const DAY = 24 * HOUR;
const clamp = (n: number) => Math.max(0, Math.min(100, n));

export const STAGES: { label: string; fromDay: number }[] = [
  { label: "あかちゃん", fromDay: STAGE_DAYS[0] },
  { label: "子犬", fromDay: STAGE_DAYS[1] },
  { label: "やんちゃ期", fromDay: STAGE_DAYS[2] },
  { label: "おとな", fromDay: STAGE_DAYS[3] },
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

/** 日付のキー（端末のローカル時刻） */
export const dayKey = (t: number) => {
  const d = new Date(t);
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
};

export const TREATS_PER_DAY = 3;

/** 最初にもらえるほね（ポイント） */
export const START_BONES = 150;
/** お世話でもらえるほね（1回）と、1日の上限 */
export const CARE_BONES = 2;
export const CARE_CAP = 30;
/** できたこと1つでもらえるほね */
export const MILESTONE_BONES = 30;

/** ほねを足す（お世話のぶんは1日の上限つき） */
export function earn(pet: Pet, n: number, from: "care" | "other" = "other", now = nowFor(pet)): { pet: Pet; got: number } {
  const today = dayKey(now);
  const w = pet.wallet.day === today ? pet.wallet : { ...pet.wallet, day: today, care: 0 };
  const got = from === "care" ? Math.max(0, Math.min(n, CARE_CAP - w.care)) : n;
  return { pet: { ...pet, wallet: { ...w, bones: w.bones + got, care: from === "care" ? w.care + got : w.care } }, got };
}

export function createPet(name: string, traits: DogTraits, photo: string | null, dogId: string | null = null, now = Date.now()): Pet {
  return {
    version: 1,
    name,
    dogId,
    // 「はじめて会った日」の写真は、むかえた日にアルバムに入る
    seen: dogId ? ["baby/base"] : [],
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
    counts: { feed: 0, play: 0, pet: 0, bath: 0, walk: 0, treat: 0 },
    diary: [{ at: now, text: `${name}がうちにやってきた。はじめまして、よろしくね。` }],
    adoptedAt: now,
    treats: { day: dayKey(now), n: 0 },
    milestones: [],
    celebrate: [],
    visits: { last: dayKey(now), streak: 1, best: 1, total: 1 },
    tricks: {},
    souvenirs: {},
    outfit: { collar: "collar-red", bandana: null },
    grownSeen: 0,
    personality: null,
    heights: [{ at: now, day: 1, cm: heightCm(0) }],
    outing: null,
    placeVisits: {},
    wallet: { bones: START_BONES, day: dayKey(now), care: 0, bonusDay: dayKey(now) },
    owned: [],
    snacks: {},
    room: { bed: null, rug: null, toy: null },
    gachaCount: 0,
    games: { catchBest: 0, day: dayKey(now), earned: 0, plays: 0 },
    contest: null,
    contestLikes: { day: dayKey(now), ids: [] },
    contestWins: 0,
  };
}

/**
 * 保存データを今の形にそろえる。古い版で保存したデータも読めるようにする。
 * 壊れたデータなら null（呼び出し側で最初からにする）。
 */
export function migrate(raw: unknown): Pet | null {
  if (!raw || typeof raw !== "object") return null;
  const p = raw as Partial<Pet>;
  if (p.version !== 1 || typeof p.name !== "string" || !p.stats || !p.traits || typeof p.bornAt !== "number") return null;
  const diary = Array.isArray(p.diary) ? p.diary : [];
  const adoptedAt = p.adoptedAt ?? diary[diary.length - 1]?.at ?? p.bornAt;
  const last = p.lastTick ?? adoptedAt;
  return {
    ...(p as Pet),
    dogId: p.dogId ?? null,
    photo: p.photo ?? null,
    timeOffset: p.timeOffset ?? 0,
    lastWalkAt: p.lastWalkAt ?? 0,
    lastTick: last,
    diary,
    seen: p.seen ?? (p.dogId ? ["baby/base"] : []),
    counts: { feed: 0, play: 0, pet: 0, bath: 0, walk: 0, treat: 0, ...(p.counts ?? {}) },
    adoptedAt,
    treats: p.treats ?? { day: dayKey(last), n: 0 },
    milestones: p.milestones ?? [],
    celebrate: p.celebrate ?? [],
    visits: p.visits ?? { last: dayKey(last), streak: 1, best: 1, total: 1 },
    tricks: p.tricks ?? {},
    souvenirs: p.souvenirs ?? {},
    outfit: p.outfit ?? { collar: "collar-red", bandana: null },
    // 前の版から続けている子は、もう見た段階の演出をくり返さない
    grownSeen: p.grownSeen ?? (p.stage as Stage) ?? 0,
    personality: p.personality ?? null,
    heights: p.heights ?? [],
    outing: p.outing ?? null,
    placeVisits: p.placeVisits ?? {},
    wallet: p.wallet ?? { bones: START_BONES, day: dayKey(last), care: 0, bonusDay: "" },
    owned: p.owned ?? [],
    snacks: p.snacks ?? {},
    room: { bed: null, rug: null, toy: null, ...(p.room ?? {}) },
    gachaCount: p.gachaCount ?? 0,
    games: p.games ?? { catchBest: 0, day: dayKey(last), earned: 0, plays: 0 },
    contest: p.contest ?? null,
    contestLikes: p.contestLikes ?? { day: dayKey(last), ids: [] },
    contestWins: p.contestWins ?? 0,
  };
}

/** 新しく達成した「できたこと」を記録し、日記に書いてお祝い待ちに入れる */
export function checkMilestones(pet: Pet, now = nowFor(pet)): Pet {
  const got = MILESTONES.filter((m) => !pet.milestones.includes(m.id) && m.done(pet, now));
  if (!got.length) return pet;
  let next: Pet = { ...pet, wallet: { ...pet.wallet, bones: pet.wallet.bones + MILESTONE_BONES * got.length }, milestones: [...pet.milestones, ...got.map((m) => m.id)], celebrate: [...pet.celebrate, ...got.filter((m) => !m.id.startsWith("stage")).map((m) => m.id)] };
  for (const m of got) next = log(next, now, m.text(pet.name));
  return next;
}

/** お祝いを見終えた */
export function clearCelebration(pet: Pet, id: string): Pet {
  return { ...pet, celebrate: pet.celebrate.filter((x) => x !== id) };
}

/** アプリを開いた（会いに来た）。連続日数を数え、久しぶりなら日記に書く */
export function visit(pet: Pet, now = nowFor(pet)): Pet {
  const today = dayKey(now);
  if (pet.visits.last === today) return pet;
  const yesterday = dayKey(now - DAY);
  const streak = pet.visits.last === yesterday ? pet.visits.streak + 1 : 1;
  let next: Pet = { ...pet, visits: { last: today, streak, best: Math.max(pet.visits.best, streak), total: pet.visits.total + 1 } };
  const away = now - pet.lastTick;
  if (away > 2 * DAY) next = log(next, now, `ひさしぶりに${pet.name}に会えた。しっぽがちぎれそうなくらい喜んでいた。`);
  return checkMilestones(next, now);
}

/**
 * 経過時間ぶんステータスを進める。
 * 思い出の子を扱うアプリなので、放置しても死んだり家出したりはしない（最低値で止まり、さみしがるだけ）。
 */
export function tick(pet: Pet, now = nowFor(pet)): Pet {
  // 端末の時計が戻された場合は、その時刻から数え直す
  if (now < pet.lastTick) return grow({ ...pet, lastTick: now }, now);
  const hours = Math.min(48, (now - pet.lastTick) / HOUR);
  if (hours < 1 / 60) return grow(pet, now);
  // 1時間ずつ進めて、昼と夜で減り方を変える（夜は眠っているのでゆっくり減り、げんきが回復する）
  const stats: Stats = { ...pet.stats };
  let napping = pet.sleeping;
  const start = now - hours * HOUR;
  for (let done = 0; done < hours; ) {
    const step = Math.min(1, hours - done);
    const sleeping = napping || isNight(start + (done + step / 2) * HOUR);
    stats.hunger = clamp(stats.hunger - 6 * step * (sleeping ? 0.4 : 1));
    stats.happy = clamp(stats.happy - 4 * step * (sleeping ? 0.3 : 1));
    stats.clean = clamp(stats.clean - 2 * step);
    stats.energy = clamp(stats.energy + (sleeping ? 25 : -3) * step);
    if (napping && stats.energy >= 100) napping = false;
    done += step;
  }
  let next: Pet = { ...pet, stats, lastTick: now, sleeping: napping };
  if (next.sleeping === false && pet.sleeping) next = log(next, now, `${pet.name}がおひるねから起きた。のびーっ。`);

  return grow(next, now);
}

/**
 * 成長：段階を上げる、おとなになった日に性格を決める、背くらべの印を毎週つける。
 * 時間を何日ぶんまとめて進めても、1回で正しい状態になる。
 */
export function grow(pet: Pet, now = nowFor(pet)): Pet {
  let next = pet;
  const age = ageDays(next, now);
  const stage = stageFor(age);
  if (stage > next.stage) {
    next = log({ ...next, stage }, now, `${pet.name}が「${STAGES[stage].label}」になった！ ぐっと大きくなったね。`);
  }
  if (next.stage >= 3 && !next.personality) {
    const id = decidePersonality(next);
    next = log({ ...next, personality: id }, now, `${pet.name}は「${PERSONALITIES[id].label}」な子に育った（${PERSONALITIES[id].why}）。`);
  }
  // 背くらべ：うちに来て1日目・8日目・15日目…に印をつける（成長をとめている間は、つけない）
  if (!next.growthPaused) {
    const day = dayNumber(next, now);
    const weeks = Math.floor((day - 1) / 7);
    const have = next.heights.length;
    if (weeks + 1 > have) {
      const marks = [...next.heights];
      for (let w = have; w <= weeks; w++) {
        const at = next.adoptedAt + w * 7 * DAY;
        const ageThen = age - (now - at) / DAY;
        marks.push({ at, day: w * 7 + 1, cm: heightCm(Math.max(0, ageThen)) });
      }
      next = { ...next, heights: marks };
    }
  }
  return checkMilestones(next, now);
}


/** 次の段階と、そこまでの日数。おとななら null */
export function nextStage(pet: Pet, now = nowFor(pet)): { stage: Stage; label: string; days: number } | null {
  const s = pet.stage;
  if (s >= 3) return null;
  const to = (s + 1) as Stage;
  return { stage: to, label: STAGES[to].label, days: Math.max(0, STAGES[to].fromDay - ageDays(pet, now)) };
}

/** 評価用：次の段階になるまで時間を進める */
export function skipToNextStage(pet: Pet): Pet {
  const n = nextStage(pet);
  if (!n) return pet;
  const p = pet.growthPaused ? setGrowthPaused(pet, false) : pet;
  return skipTime(p, n.days * 24 + 0.25);
}

export function moodOf(pet: Pet, now = nowFor(pet)): Mood {
  const { hunger, happy, clean, energy } = pet.stats;
  if (pet.sleeping) return "sleeping";
  if (energy < 20 || isNight(now)) return "sleepy";
  if (hunger < 25 || happy < 25 || clean < 15) return "sad";
  if (happy > 70 && hunger > 45) return "happy";
  return "normal";
}

export function log(pet: Pet, at: number, text: string): Pet {
  return { ...pet, diary: [{ at, text }, ...pet.diary].slice(0, 1000) };
}

export type ActionId = "feed" | "treat" | "play" | "pet" | "bath" | "walk" | "sleep";
export type ActionResult = { pet: Pet; say: string; ok: boolean; souvenir?: Souvenir };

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
    pet: checkMilestones(earn({ ...p, ...next, stats: s, counts, bond: p.bond + bond }, CARE_BONES, "care", now).pet, now),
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
    case "treat": {
      const today = dayKey(now);
      const used = p.treats.day === today ? p.treats.n : 0;
      if (used >= TREATS_PER_DAY) return no("おやつは また あしたね");
      if (s.hunger > 95) return no("もうはいらないよ〜");
      s.hunger = clamp(s.hunger + 10);
      s.happy = clamp(s.happy + 12);
      counts.treat++;
      return done({ treats: { day: today, n: used + 1 } }, pick(["やったー！おやつ！", "これ だいすき！", "もういっこ…だめ？"]), 2);
    }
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
      // おみやげを持って帰ってくる（季節と時間で変わる）
      const gift = findSouvenir(now, p.souvenirs);
      const isNew = !p.souvenirs[gift.id];
      const souvenirs = { ...p.souvenirs, [gift.id]: (p.souvenirs[gift.id] ?? 0) + 1 };
      const r = done({ lastWalkAt: now, souvenirs }, `さんぽ たのしかった！`, firstToday ? 8 : 4);
      let logged = log(r.pet, now, `おさんぽで${find}。`);
      logged = log(logged, now, `おみやげ：${gift.label}。${gift.text}。`);
      return { ...r, pet: logged, say: isNew ? `おみやげ！「${gift.label}」` : `${find}よ！`, souvenir: gift };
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
  // おとなは性格のセリフがまじる
  if (pet.personality && Math.random() < 0.5) return pick(PERSONALITIES[pet.personality].lines);
  if (mood === "happy") return pick(["だいすき！", "きょうもいい日！", `${n}だよ！`, "わんっ！"]);
  return pick(["わん", "なにしてあそぶ？", "くんくん"]);
}

/** 写真をアルバムに入れる */
export function markSeen(pet: Pet, key: string): Pet {
  return pet.seen.includes(key) ? pet : { ...pet, seen: [...pet.seen, key] };
}

/** きょう残っているおやつの数 */
export function treatsLeft(pet: Pet, now = nowFor(pet)) {
  return pet.treats.day === dayKey(now) ? Math.max(0, TREATS_PER_DAY - pet.treats.n) : TREATS_PER_DAY;
}

/** おなかが「すいた」（25未満）になるまでの時間（ミリ秒）。通知の予定に使う。夜はゆっくり減るので短めに見積もる */
export function msUntilHungry(pet: Pet) {
  const h = pet.stats.hunger;
  if (h < 25) return 0;
  return ((h - 25) / 6) * HOUR;
}

/** 名前を変える */
export function rename(pet: Pet, name: string): Pet {
  const n = name.trim();
  if (!n || n === pet.name) return pet;
  return log({ ...pet, name: n }, nowFor(pet), `きょうから「${n}」と呼ぶことにした。`);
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
