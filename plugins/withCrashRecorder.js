/**
 * ネイティブの例外（NSException）で落ちたとき、その理由を端末に残す config plugin。
 *
 * AppDelegate.swift（prebuild で作られる。ios/ は手で書き換えない）に NSSetUncaughtExceptionHandler を入れ、
 * 例外名・理由・userInfo・スタックを Documents/last-native-crash.txt に書き、NSLog にも出す。
 * 次に開いたとき src/lib/crashLog.ts が読み、src/components/CrashNotice.tsx が画面に出す。
 * 書くのは端末の中だけで、外へは送らない。
 */
const { withAppDelegate } = require("expo/config-plugins");

const MARK = "wanchicchi crash recorder";
const CALL = `    installWanchicchiCrashRecorder() // ${MARK}\n`;
const FUNC = `
// ${MARK} (plugins/withCrashRecorder.js)
private func installWanchicchiCrashRecorder() {
  NSSetUncaughtExceptionHandler { exception in
    var lines: [String] = [ISO8601DateFormatter().string(from: Date())]
    lines.append("\\(exception.name.rawValue): \\(exception.reason ?? "")")
    if let info = exception.userInfo, !info.isEmpty {
      lines.append("userInfo: \\(info)")
    }
    lines.append(contentsOf: exception.callStackSymbols.prefix(40))
    let text = String(lines.joined(separator: "\\n").prefix(8000))
    NSLog("[wanchicchi-crash] %@", text as NSString)
    if let dir = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask).first {
      try? text.write(to: dir.appendingPathComponent("last-native-crash.txt"), atomically: true, encoding: .utf8)
    }
  }
}
`;

function addCrashRecorder(src) {
  if (src.includes(MARK)) return src;
  const re = /didFinishLaunchingWithOptions[^{]*\)\s*->\s*Bool\s*\{\n/;
  if (!re.test(src)) throw new Error("withCrashRecorder: AppDelegate.swift の didFinishLaunchingWithOptions が見つかりません");
  const withFoundation = /^import Foundation$/m.test(src) ? src : `import Foundation\n${src}`;
  return withFoundation.replace(re, (m) => m + CALL) + FUNC;
}

module.exports = function withCrashRecorder(config) {
  return withAppDelegate(config, (c) => {
    if (c.modResults.language !== "swift") throw new Error("withCrashRecorder: Swift の AppDelegate だけに対応しています");
    c.modResults.contents = addCrashRecorder(c.modResults.contents);
    return c;
  });
};
module.exports.addCrashRecorder = addCrashRecorder;
