// app.json をそのまま使う。GitHub Pages 用の web 版を作るときだけ、置き場所（/wanchicchi）を足す。
// iPhone のビルド（Codemagic）では WEB_BASE_URL を設定しないので、何も変わらない。
module.exports = ({ config }) =>
  process.env.WEB_BASE_URL ? { ...config, experiments: { ...config.experiments, baseUrl: process.env.WEB_BASE_URL } } : config;
