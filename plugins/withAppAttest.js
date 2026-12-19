/**
 * App Attest（本物のアプリかどうかをサーバーが確かめる仕組み）の権限を、ビルドのときだけ足す。
 *
 * Apple Developer の Identifiers で jp.ichinose.wanchicchi に「App Attest」を有効にしてから、
 * ビルドの環境変数 WANCHICCHI_APP_ATTEST=1 を付ける（Codemagic のワークフローの環境変数。秘密の値ではない）。
 * 有効にする前に権限だけ足すと、署名のプロファイルと合わずにビルドが失敗するので、既定では足さない。
 * 値は production（TestFlight・App Store 版の環境）。
 */
const { withEntitlementsPlist } = require("expo/config-plugins");

module.exports = function withAppAttest(config) {
  if (process.env.WANCHICCHI_APP_ATTEST !== "1") return config;
  return withEntitlementsPlist(config, (c) => {
    c.modResults["com.apple.developer.devicecheck.appattest-environment"] = "production";
    return c;
  });
};
