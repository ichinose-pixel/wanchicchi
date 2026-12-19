// 3Dモデル（.glb）をアセットとして読み込めるようにする
const path = require("path");
const { getDefaultConfig } = require("expo/metro-config");

const config = getDefaultConfig(__dirname);
config.resolver.assetExts.push("glb");

// three を、どこから読んでも ES モジュール版（three.module.js）にする。
// @react-three/fiber の端末向けビルドは CommonJS で require("three") するため、そのままだと three.cjs が選ばれる。
// three r187 の three.cjs は最初に Node の process.emitWarning を呼ぶが、React Native の process にはこれがなく、
// リリース版で「TypeError: undefined is not a function」になって、ホームを開いた瞬間にアプリが落ちていた。
// （web は ES モジュール版を読むので出なかった。テストは Node で動くので出なかった）
const THREE_ESM = path.join(path.dirname(require.resolve("three")), "three.module.js");
const upstream = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (moduleName === "three") return { type: "sourceFile", filePath: THREE_ESM };
  return (upstream ?? context.resolveRequest)(context, moduleName, platform);
};

module.exports = config;
