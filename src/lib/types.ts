/** 写真から読み取る見た目の特徴（server/src/traits.ts と同じ形） */
export type DogTraits = {
  isDog: boolean;
  breedGuess: string;
  coatBase: string;
  coatAccent: string;
  coatThird: string;
  pattern: "solid" | "chest" | "mask" | "saddle" | "spots" | "tricolor";
  earType: "floppy" | "erect" | "semi";
  muzzle: "short" | "medium" | "long";
  fur: "smooth" | "fluffy" | "curly";
  tail: "curled" | "straight" | "short";
  eyeColor: string;
  noseColor: string;
  sizeClass: "small" | "medium" | "large";
  charmPoint: string;
};

export type Stats = { hunger: number; happy: number; clean: number; energy: number };

export type DiaryEntry = { at: number; text: string };

export type Pet = {
  version: 1;
  name: string;
  /** デモの子の ID（src/media/catalog.ts）。null ならイラスト表示 */
  dogId?: string | null;
  traits: DogTraits;
  /** 取り込んだ元写真（縮小済み data URI） */
  photo: string | null;
  bornAt: number;
  lastTick: number;
  stats: Stats;
  /** なかよし度（累積） */
  bond: number;
  sleeping: boolean;
  growthPaused: boolean;
  /** 成長を止めたときの経過日数 */
  pausedAge: number | null;
  /** 開発用の時間スキップ（ミリ秒） */
  timeOffset: number;
  lastWalkAt: number;
  stage: Stage;
  counts: { feed: number; play: number; pet: number; bath: number; walk: number };
  diary: DiaryEntry[];
  /** アルバムに入った写真のキー（例 baby/eat） */
  seen?: string[];
};

export type Stage = 0 | 1 | 2 | 3;
export type Mood = "happy" | "normal" | "sad" | "sleepy" | "sleeping";
