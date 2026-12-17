# リリースまでの手順

「写真から思い出の子を再現する機能」は含めない、最初の版（1.0）を出すまでの手順です。
☐ はオーナーが決める・用意するもの、✅ は対応済みです。

## 1. 決めること・用意するもの

- ☐ **売り方**（[monetization.md](monetization.md)）。課金するなら、アプリ内課金の組み込みが追加で必要
- ☐ **運営者名**：個人名か屋号か法人名か。`src/lib/config.ts` の `operator` に入れる
- ☐ **お問い合わせ先**：サポート用のメールアドレスかフォームのURL。`src/lib/config.ts` に入れる（個人のメールは避け、専用のものを推奨）
- ☐ **アプリのID**：`app.json` の `jp.example.wanchicchi` を、持っているドメインの逆順（例 `jp.co.example.wanchicchi`）に変える。一度ストアに出すと変えられない
- ☐ **Apple Developer Program**（年 99 USD）と **Google Play Console**（初回 25 USD）の登録
- ☐ **デモの子の写真の利用条件**：Higgsfield の契約プランで、生成画像を有料アプリに使えるか（商用利用）を確認
- ☐ 有料にする場合は「特定商取引法に基づく表記」のページも用意する（作成は手伝えます）

## 2. 設定を差し替えたら

```bash
npm run legal      # 規約・ポリシーのMarkdown（docs/privacy.md, docs/terms.md）を作り直す
npm run licenses   # ライセンス一覧を作り直す（パッケージを追加したとき）
npm run typecheck
npm test
```

プライバシーポリシーのURLはストア登録に必須です。GitHub の公開リポジトリなら次のURLが使えます（GitHub Pages を使うと見た目が整います）。

- https://github.com/ichinose-pixel/wanchicchi/blob/main/docs/privacy.md
- https://github.com/ichinose-pixel/wanchicchi/blob/main/docs/terms.md

## 3. ビルド（EAS）

```bash
npx eas-cli@latest login
npx eas-cli@latest init                        # プロジェクトIDが app.json に入る
npx eas-cli@latest build --profile development  # 実機確認用（通知はシミュレーターでは確かめにくい）
npx eas-cli@latest build --profile production --platform all
npx eas-cli@latest submit --platform ios
npx eas-cli@latest submit --platform android
```

## 4. 実機で確かめること

- ☐ 子犬をむかえる → お世話6種 → アルバム → 設定 の一通り
- ☐ お知らせを許可 → アプリを閉じる → 通知が届く、夜（21時〜8時）は鳴らない
- ☐ アプリを数日開かずに戻る → 「ひさしぶり」の日記、ステータスが0で止まっている
- ☐ 端末の時計を進める/戻す → 壊れない
- ☐ 文字サイズを最大にしても、ボタンや文字が切れない
- ☐ 機内モードでも動く（通信は使っていない）
- ☐ データを消して最初から → 初めの画面に戻る、通知も止まる

## 5. ストア登録

掲載文の案は [store-listing.md](store-listing.md) にあります。

- ☐ スクリーンショット：iPhone 6.9インチ（1320×2868）、Android スマホ。デモの子の写真が入ってから撮る
- ☐ App Store の「App のプライバシー」：**データの収集なし**（端末の外に送っていないため）
- ☐ Google Play の「データ セーフティ」：収集・共有なし
- ☐ 年齢区分：4+（App Store）／ 全年齢（IARC）
- ✅ 輸出コンプライアンス：独自の暗号化なし（`ITSAppUsesNonExemptEncryption: false`）
- ✅ iPad 対応はしない（`supportsTablet: false`。iPad 用のスクリーンショットが不要になる）

## 対応済み

- ✅ アプリアイコン、Android のアダプティブアイコン・モノクロアイコン、スプラッシュ、通知アイコン（`npm run icons` で描き直せる）
- ✅ 使っていない権限の削除（カメラ・写真・マイクなど）
- ✅ 試作用の時間スキップと、描画確認の画面は開発版にだけ出る
- ✅ プライバシーポリシー・利用規約・ライセンスをアプリ内に表示
- ✅ 予期しないエラーの画面、保存データの移行
- ✅ ゲームロジックの自動テスト
