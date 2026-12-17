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
  counts: Counts;
  diary: DiaryEntry[];
  /** アルバムに入った写真のキー（例 baby/eat） */
  seen: string[];
  /** うちに来た日時（成長を止めても動かない） */
  adoptedAt: number;
  /** その日のおやつ回数 */
  treats: { day: string; n: number };
  /** 達成した「できたこと」の ID */
  milestones: string[];
  /** まだお祝いしていない「できたこと」の ID */
  celebrate: string[];
  /** 会いに来た日の記録（連続日数） */
  visits: { last: string; streak: number; best: number; total: number };
  /** しつけ・芸の練習回数（src/lib/tricks.ts の TrickId ごと） */
  tricks: Partial<Record<"sit" | "down" | "paw" | "wait" | "spin", number>>;
  /** おさんぽのおみやげ（id ごとの数） */
  souvenirs: Record<string, number>;
  /** 身につけているもの（src/lib/outfits.ts の id） */
  outfit: { collar: string | null; bandana: string | null };
  /** 成長の瞬間（起きたら大きくなっている演出）を見せ終えた段階 */
  grownSeen: Stage;
  /** おとなになった日に決まる性格（src/lib/personality.ts の id）。それまでは null */
  personality: "amaenbo" | "yancha" | "ottori" | "orikou" | null;
  /** 背くらべ：毎週の肩の高さ（cm） */
  heights: { at: number; day: number; cm: number }[];
  /** おでかけ中なら、その行き先（src/lib/places.ts）と出かけた時刻・見つけた数 */
  outing: { place: "park" | "dogrun" | "beach"; at: number; finds: number } | null;
  /** おでかけ先ごとの回数 */
  placeVisits: Partial<Record<"park" | "dogrun" | "beach", number>>;
  /** ほね（アプリ内のポイント）。day と care は、その日お世話でもらった数（上限つき） */
  wallet: { bones: number; day: string; care: number; bonusDay: string };
  /** ショップ・ガチャで手に入れたもの（おやつ以外。src/lib/shop.ts の id） */
  owned: string[];
  /** 買ったおやつの残り */
  snacks: Record<string, number>;
  /** おへやに置いているもの */
  room: Record<RoomSlot, string | null>;
  gachaCount: number;
  /** ミニゲーム：いちばんの点と、その日にもらったほね（上限つき） */
  games: { catchBest: number; day: string; earned: number; plays: number };
  /** フォトコンテストに出している写真（週ごと） */
  contest: { week: number; photoId: string; uri: string; at: number; claimed: boolean } | null;
  contestLikes: { day: string; ids: string[] };
  contestWins: number;
};

export type RoomSlot = "bed" | "rug" | "toy";

export type Counts = { feed: number; play: number; pet: number; bath: number; walk: number; treat: number };

export type Stage = 0 | 1 | 2 | 3;
export type Mood = "happy" | "normal" | "sad" | "sleepy" | "sleeping";
