/**
 * アプリが落ちた理由を端末に残し、次に開いたときに画面とログへ出す。
 *
 * - JS の例外: ErrorUtils のグローバルハンドラで、落ちる直前に文面とスタックを書く（last-js-crash.json）。
 *   リリース版で JS の致命的な例外が起きると、RN は ExceptionsManager（ネイティブの void メソッド）経由で
 *   NSException を投げてアプリを終了させる。クラッシュログには例外の文面が残らないので、ここで先に控える。
 * - ネイティブの例外: config plugin（plugins/withCrashRecorder.js）が AppDelegate に
 *   NSSetUncaughtExceptionHandler を入れ、例外名・理由・userInfo・スタックを書く（last-native-crash.txt）。
 *
 * ファイルはアプリの Documents に置く。外へは送らない。
 */
export const JS_CRASH_FILE = "last-js-crash.json";
export const NATIVE_CRASH_FILE = "last-native-crash.txt";

export type CrashRecord = { kind: "js" | "native"; at: string; text: string };

type GlobalHandler = (error: unknown, isFatal?: boolean) => void;
type ErrorUtilsLike = { getGlobalHandler(): GlobalHandler; setGlobalHandler(h: GlobalHandler): void };

/** 例外を、人が読める短い文にする（文面 + スタックの先頭） */
export function describeError(error: unknown, isFatal?: boolean): string {
  const e = error as { name?: string; message?: string; stack?: string; componentStack?: string } | null;
  const head = e && typeof e === "object" ? `${e.name ?? "Error"}: ${e.message ?? String(error)}` : String(error);
  const stack = e && typeof e === "object" && typeof e.stack === "string" ? e.stack.split("\n").slice(0, 12).join("\n") : "";
  return [`${isFatal ? "[fatal] " : ""}${head}`, stack].filter(Boolean).join("\n").slice(0, 4000);
}

// expo-file-system はネイティブのみ。web とテスト（node）では使わない
function fs(): typeof import("expo-file-system") | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { Platform } = require("react-native") as typeof import("react-native");
    if (Platform.OS === "web") return null;
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require("expo-file-system");
  } catch {
    return null;
  }
}

function writeText(name: string, text: string) {
  const m = fs();
  if (!m) return;
  try {
    const f = new m.File(m.Paths.document, name);
    if (!f.exists) f.create();
    f.writeSync(text);
  } catch {
    // 記録に失敗しても、元の処理（落ちる・続ける）は変えない
  }
}

function takeText(name: string): string | null {
  const m = fs();
  if (!m) return null;
  try {
    const f = new m.File(m.Paths.document, name);
    if (!f.exists) return null;
    const text = f.textSync();
    f.delete();
    return text;
  } catch {
    return null;
  }
}

let installed = false;

/** 起動時に一度だけ呼ぶ。以前のハンドラ（RN の既定の処理）はそのまま後で呼ぶ */
export function installCrashRecorder(utils: ErrorUtilsLike | undefined = (globalThis as { ErrorUtils?: ErrorUtilsLike }).ErrorUtils) {
  if (installed || !utils) return;
  installed = true;
  const prev = utils.getGlobalHandler();
  utils.setGlobalHandler((error, isFatal) => {
    const text = describeError(error, isFatal);
    // デバイスのログ（Console.app / Codemagic のシミュレーターログ）にも残す
    console.error(`[wanchicchi-crash] ${text}`);
    if (isFatal) writeText(JS_CRASH_FILE, JSON.stringify({ at: new Date().toISOString(), text }));
    prev(error, isFatal);
  });
}

/** 前回落ちたときの記録を取り出す（取り出したら消す） */
export function takeLastCrash(): CrashRecord[] {
  const out: CrashRecord[] = [];
  const js = takeText(JS_CRASH_FILE);
  if (js) {
    try {
      const j = JSON.parse(js) as { at?: string; text?: string };
      out.push({ kind: "js", at: j.at ?? "", text: j.text ?? js });
    } catch {
      out.push({ kind: "js", at: "", text: js });
    }
  }
  const native = takeText(NATIVE_CRASH_FILE);
  if (native) out.push({ kind: "native", at: "", text: native.slice(0, 4000) });
  for (const c of out) console.warn(`[wanchicchi-crash] previous ${c.kind} crash ${c.at}\n${c.text}`);
  return out;
}
