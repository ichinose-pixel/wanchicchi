#!/usr/bin/env bash
# iPhone シミュレーターで「子犬を選ぶ → なまえ → この子をむかえる」を自動で操作し、落ちないことを確かめる。
# Codemagic の ios-testflight（アップロード前）と ios-sim-e2e から呼ぶ。expo prebuild と pod install の後に実行する。
# 落ちたら（またはホームの 3D が出なければ）失敗で終わり、TestFlight へのアップロードには進まない。
# 秘密の値は使わない・出さない。
set -euo pipefail

BUNDLE_ID="${BUNDLE_ID:?}"
XCODE_WORKSPACE="${XCODE_WORKSPACE:-ios/app.xcworkspace}"
XCODE_SCHEME="${XCODE_SCHEME:-app}"
BREEDS="${E2E_BREEDS:-shiba poodle dachshund}"
OUT="${CM_BUILD_DIR:-$PWD}/artifacts/e2e"
DERIVED="${CM_BUILD_DIR:-$PWD}/build/sim"
mkdir -p "$OUT"

echo "== Release 構成でシミュレーター用にビルド（署名なし・JS は本番と同じく埋め込み）"
set -o pipefail
xcodebuild \
  -workspace "$XCODE_WORKSPACE" -scheme "$XCODE_SCHEME" -configuration Release \
  -sdk iphonesimulator -destination "generic/platform=iOS Simulator" \
  -derivedDataPath "$DERIVED" ARCHS=arm64 ONLY_ACTIVE_ARCH=YES CODE_SIGNING_ALLOWED=NO \
  build > "$OUT/xcodebuild-sim.log" 2>&1 || { tail -n 80 "$OUT/xcodebuild-sim.log"; exit 1; }
APP=$(find "$DERIVED/Build/Products/Release-iphonesimulator" -maxdepth 1 -name "*.app" -print -quit)
test -n "$APP"
EXE=$(/usr/libexec/PlistBuddy -c "Print :CFBundleExecutable" "$APP/Info.plist")
echo "app: $APP ($EXE)"

echo "== シミュレーターを起動"
UDID=$(xcrun simctl list devices available -j | python3 -c '
import json, sys, re
d = json.load(sys.stdin)["devices"]
best = None
for rt, devs in d.items():
    m = re.search(r"iOS-(\d+)-(\d+)", rt)
    if not m:
        continue
    ver = (int(m.group(1)), int(m.group(2)))
    for x in devs:
        if x.get("isAvailable") and x["name"].startswith("iPhone") and "SE" not in x["name"]:
            if best is None or ver > best[0]:
                best = (ver, x["udid"], x["name"])
if not best:
    sys.exit("no iPhone simulator")
print(best[1])
sys.stderr.write("simulator: %s iOS %d.%d\n" % (best[2], *best[0]))
')
xcrun simctl boot "$UDID" 2>/dev/null || true
xcrun simctl bootstatus "$UDID" -b > /dev/null
xcrun simctl install "$UDID" "$APP"

echo "== Maestro を用意（オープンソース・無料）"
if ! command -v maestro > /dev/null; then
  curl -fsSL "https://get.maestro.mobile.dev" | bash > /dev/null
  export PATH="$PATH:$HOME/.maestro/bin"
fi
export MAESTRO_CLI_NO_ANALYTICS=1 MAESTRO_CLI_ANALYSIS_NOTIFICATION_DISABLED=true
maestro --version

collect() {
  local tag="$1"
  echo "---- $tag: 端末に残った落ちた理由（crashLog / withCrashRecorder）"
  local data
  data=$(xcrun simctl get_app_container "$UDID" "$BUNDLE_ID" data 2>/dev/null || true)
  if [ -n "$data" ]; then
    for f in "$data/Documents/last-js-crash.json" "$data/Documents/last-native-crash.txt"; do
      if [ -f "$f" ]; then echo "[$(basename "$f")]"; cat "$f"; echo; cp "$f" "$OUT/$tag-$(basename "$f")"; fi
    done
  fi
  echo "---- $tag: アプリのログ（[wanchicchi-crash] と例外）"
  xcrun simctl spawn "$UDID" log show --last 10m --style compact \
    --predicate "process == \"$EXE\" AND (eventMessage CONTAINS \"wanchicchi-crash\" OR eventMessage CONTAINS[c] \"exception\" OR messageType == error OR messageType == fault)" \
    > "$OUT/$tag-device.log" 2>&1 || true
  tail -n 60 "$OUT/$tag-device.log" || true
  echo "---- $tag: クラッシュレポート"
  find "$HOME/Library/Logs/DiagnosticReports" -newer "$OUT/start" \( -name "$EXE*.ips" -o -name "$EXE*.crash" \) -exec cp {} "$OUT/" \; -exec head -c 6000 {} \; 2>/dev/null || true
}

touch "$OUT/start"
fail=0
for breed in $BREEDS; do
  echo "== 通しテスト: $breed"
  if ! maestro --device "$UDID" test -e BREED="$breed" --format junit --output "$OUT/maestro-$breed.xml" \
      --debug-output "$OUT/maestro-$breed" .maestro/welcome.yaml; then
    echo "!! $breed: 操作の途中で失敗（落ちた、または 3D が出なかった）"
    fail=1
  fi
  # ホームが出てからしばらく描画を続けさせ、そのあとも生きているか
  sleep 15
  # 一覧はいったん変数に受けてから探す。`launchctl list | grep -q` だと、grep が見つけた時点で読むのをやめ、
  # launchctl が SIGPIPE（signal 13: Broken pipe）で終わり、pipefail のせいで「アプリが終了している」と誤判定する
  procs=$(xcrun simctl spawn "$UDID" launchctl list 2>&1) || { echo "!! $breed: プロセス一覧を取れない"; echo "$procs" | tail -n 5; fail=1; }
  if [ "$fail" -eq 0 ] && ! grep -Fq "UIKitApplication:$BUNDLE_ID" <<< "$procs"; then
    echo "!! $breed: アプリが終了している"
    fail=1
  fi
  xcrun simctl io "$UDID" screenshot "$OUT/home-$breed.png" > /dev/null 2>&1 || true
  if [ "$fail" -ne 0 ]; then
    collect "$breed"
    break
  fi
  echo "ok: $breed"
done

xcrun simctl shutdown "$UDID" > /dev/null 2>&1 || true
if [ "$fail" -ne 0 ]; then
  echo "シミュレーターの通しテストに失敗したため、TestFlight には上げません。"
  exit 1
fi
echo "シミュレーターの通しテスト: すべて落ちずにホームの 3D まで進みました（${BREEDS}）"
