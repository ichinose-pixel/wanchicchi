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
  /** 犬種（src/lib/breeds.ts の id）。3Dのモデルもこれで決まる */
  dogId: string;
  traits: DogTraits;
  /** 取り込んだ元写真（縮小済み data URI）。あるときは犬種モデルを写真の毛色に塗り替えて見せる（写真から・段階1） */
  photo: string | null;
  /** 写真から作る専用の3Dモデル（写真から・段階2）。頼んでいなければ null */
  custom: CustomModel | null;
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

/** 写真から作る専用の3Dモデルの状態（サーバーで作り、できたら端末に保存する） */
export type CustomModel = {
  /** サーバーの受付番号（推測できない長さの乱数） */
  jobId: string;
  /** queued 順番待ち・working 作成中・done 端末に保存済み・failed 失敗 */
  status: "queued" | "working" | "done" | "failed";
  /** いまの工程（check 犬かどうか・image 全身の子犬の絵・model 立体化・rig 骨と動き・save 端末に保存） */
  step: string | null;
  /** 端末に保存した GLB の file:// URI（done のとき） */
  uri: string | null;
  /** 失敗の理由（利用者に見せる短い文） */
  error: string | null;
  requestedAt: number;
  doneAt: number | null;
  /** できあがりのお知らせを見たか */
  seen: boolean;
  /** 専用モデルで見せるか（いつでも犬種モデルにもどせる） */
  use: boolean;
};

export type RoomSlot = "bed" | "rug" | "toy";

export type Counts = { feed: number; play: number; pet: number; bath: number; walk: number; treat: number };

export type Stage = 0 | 1 | 2 | 3;
export type Mood = "happy" | "normal" | "sad" | "sleepy" | "sleeping";
