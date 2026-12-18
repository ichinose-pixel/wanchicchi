# TestFlight に出す手順（Codemagic、Mac なし）

ビルドと TestFlight へのアップロードは、hamudoku と同じく **Codemagic** で行います。Expo のアカウントや EAS は使いません。
App Store Connect の API キーは、hamudoku で Codemagic に登録済みのものを使います（同じ個人チームなので、そのまま使えます）。

| 項目 | 値 |
|---|---|
| Apple Developer | 一ノ瀬さんの個人名義（個人チーム） |
| Team ID | `Q632QFMNAP`（hamudoku と同じ） |
| アプリのID（Bundle ID / Android の package） | `jp.ichinose.wanchicchi`（App Store Connect にアプリを作ると変えられません） |
| Codemagic の設定 | リポジトリ直下の `codemagic.yaml`、ワークフロー `ios-testflight`（手動実行のみ） |

> **秘密の値（API キーの .p8、証明書の .p12 とパスワード）は、Codemagic と Apple の画面にだけ入力してください。チャットやイシュー、コミットには貼らないでください。**
> このリポジトリは公開なので、`codemagic.yaml` には秘密の値を書かず、ログにも出さない作りにしています。

## 本人がブラウザで行うこと

### 1. 未同意の規約がないか確認する（アップロードで止まる原因になります）

1. https://developer.apple.com/account を開く。上部に「Program License Agreement に同意してください」などの帯が出ていたら、内容を確認して同意する
2. https://appstoreconnect.apple.com →「ビジネス」（旧「契約／税金／口座情報」）を開き、「有効」になっていない契約や、同意待ちの規約がないか確認する（無料アプリなら「無料 App」の契約が有効であれば足ります）
3. Apple Developer Program の有効期限が切れていないか（切れていれば更新）

### 2. Identifiers に Bundle ID を登録する

1. https://developer.apple.com/account/resources/identifiers/list → 「＋」
2. 「App IDs」→「App」→ 続ける
3. Description: `わんちっち`、Bundle ID: **Explicit** で `jp.ichinose.wanchicchi`
4. Capabilities で **Push Notifications** にチェック（お知らせ機能がこの権限を使います。チェックがないと署名で失敗します）
5. 登録

### 3. App Store Connect に新規 App を作る

1. https://appstoreconnect.apple.com/apps →「＋」→「新規 App」
2. プラットフォーム: iOS／名前: `わんちっち`（使われていたら「わんちっち 子犬育成」など）／プライマリ言語: 日本語／バンドルID: `jp.ichinose.wanchicchi`／SKU: `wanchicchi`（自由な英数字）／ユーザアクセス: フルアクセス
3. 作成するだけで大丈夫です。ビルド番号を決めるときに、Codemagic がこのアプリを Bundle ID で探します（アプリの Apple ID を設定に書く必要はありません）

### 4. App Store 用のプロビジョニングプロファイルを用意する

Codemagic の署名は、**Code signing identities に登録した、`jp.ichinose.wanchicchi` 用の証明書とプロファイルを自動で選んで使う**方式です（`codemagic.yaml` の `ios_signing: distribution_type: app_store`）。
証明書は hamudoku 用に登録済みの配布用証明書（`hamudoku-distribution`）をそのまま使えます。配布用証明書はアプリごとではなくチームに1つあればよいためです。新しく必要なのはプロファイルだけです。

1. https://developer.apple.com/account/resources/profiles/list →「＋」
2. 「Distribution」の **App Store Connect** → 続ける
3. App ID: `jp.ichinose.wanchicchi` を選ぶ
4. 証明書: hamudoku と同じ配布用証明書（Codemagic の「iOS certificates」に出ている `hamudoku-distribution` と有効期限が同じもの）を選ぶ
5. プロファイル名: `wanchicchi App Store` → 生成（ダウンロードは不要）
6. Codemagic → チーム設定 →「codemagic.yaml settings」→「Code signing identities」→「iOS provisioning profiles」→「Fetch profiles」
7. 「App Store profiles」の `wanchicchi App Store` を選び、Reference name に `wanchicchi-app-store` と入れて「Download selected」
8. 一覧で、このプロファイルの「Certificate」欄に**緑のチェック**が付いていることを確かめる（付いていなければ、手順4で違う証明書を選んでいます）

### 5. Codemagic に wanchicchi リポジトリを追加する

1. https://codemagic.io/apps →「Add application」
2. チーム: hamudoku と同じチーム／Git プロバイダ: GitHub／リポジトリ: `ichinose-pixel/wanchicchi`
3. プロジェクトの種類を聞かれたら **React Native App** を選ぶ。設定は「codemagic.yaml」を使う方式にする（Workflow Editor ではない）
4. リポジトリ一覧に出てこないときは、GitHub の Codemagic アプリの設定（https://github.com/settings/installations）で、wanchicchi へのアクセスを許可する

### 6. App Store Connect 連携の名前を確認する

1. Codemagic → チーム設定 →「Team integrations」→「Developer Portal」→「Manage keys」
2. 登録済みのキーの名前を確認する。`codemagic.yaml` には hamudoku と同じ **`Codemagic hamudoku`** と書いてあります
3. 名前が違えば、その名前を教えてください（`codemagic.yaml` の `app_store_connect:` の行を直します。名前は秘密ではありません）
4. あわせて、そのキーのアクセス権が **Admin** か **App Manager** であることを確認する（アップロードとビルド番号の取得に必要です）

## ビルドして TestFlight へ送る

1. Codemagic → wanchicchi →「Start new build」
2. ブランチ `main`、ワークフロー **wanchicchi TestFlight upload (manual)** →「Start new build」
3. 45〜80分ほどで終わります（シミュレーターでの通しテストのため、ビルドを 2 回します）。そのあと Apple 側の処理に 10〜30 分ほどかかり、App Store Connect の TestFlight に出てきます

### ワークフローがしていること（`codemagic.yaml`）

1. Bundle ID が `jp.ichinose.wanchicchi`、チームが `Q632QFMNAP` であることを確認
2. `npm ci` とテスト
3. `npx expo prebuild --platform ios` で `ios/` を作り、`pod install`（`ios/` はリポジトリには入れません）
4. **シミュレーターで通しテスト**（`scripts/ci/ios_sim_e2e.sh` と `.maestro/welcome.yaml`）: 本番と同じ Release 構成でシミュレーター用にビルドし、iPhone シミュレーターで「子犬をむかえる → 犬種を選ぶ → なまえを入れる → この子をむかえる → ホームの 3D が出る → なでる」を柴犬・トイプードル・ダックスフンドの順に自動で操作します（操作はオープンソースの Maestro）。途中で落ちたり 3D が出なかったりしたら、**ここで止まり、以降（署名・アップロード）には進みません**。落ちた理由・ログ・スクリーンショットは成果物 `artifacts/e2e/` に残ります
5. Code signing identities の証明書とプロファイルで、App Store 用に署名する設定にする（`xcode-project use-profiles`）
6. ビルド番号を、App Store Connect にある最新の番号 ＋1 にする（初回は 1）
7. 署名した IPA を作る（`xcode-project build-ipa`）
8. 署名のチームが `Q632QFMNAP` であることを確かめてから、App Store Connect にアップロード（`app-store-connect publish`）

hamudoku と同じく、アップロードまでで止めています。外部テストの審査への提出や、テスターのグループへの配布は自動では行いません。

### シミュレーターの通しテストだけを回す

直したかどうかを TestFlight に上げずに確かめるときは、ワークフロー **wanchicchi simulator E2E only (manual, no upload)** を選びます。署名も API キーも使わず、25〜45分ほどです。

## 落ちた理由の記録

アプリが落ちると、理由（例外の文面・どの処理か・スタックの先頭）を端末の中に書き残し、**次に開いたときに画面に出します**（「前回、アプリが終了してしまいました」）。そのスクリーンショットを送ってもらえれば、原因を推測でなく特定できます。端末の外へは送りません。

- JS の例外: `src/lib/crashLog.ts`（リリース版では JS の致命的な例外がネイティブの例外になって落ちるため、その前に控えます）
- ネイティブの例外: `plugins/withCrashRecorder.js`（prebuild で AppDelegate に `NSSetUncaughtExceptionHandler` を入れます）
- 3D の描画中の例外は、落とさずにホームの「もう一度よびだす」の画面に切り替え、理由を小さく出します（`src/three/safeFrame.ts`）

## iPhone に入れる

1. App Store Connect → アプリ → TestFlight
2. 「内部テスト」のグループを作り、自分（と試してほしい人）を追加する
3. iPhone に「TestFlight」アプリを入れ、届いた招待から「わんちっち」をインストール

社外の人に配る（外部テスト）場合は、App Store Connect で外部テストのグループを作ってビルドを追加すると、Apple の簡単な審査（1日ほど）があります。

## 2回目以降

コードを `main` に反映したら、Codemagic で「Start new build」を押すだけです。ビルド番号は自動で増えます。
アプリのバージョン（1.0.0 など）を上げるときは、`app.json` の `version` を変えます。

## ストアの文言と TestFlight のテスト内容

サブタイトル・概要・キーワード・TestFlight の「テスト内容」などは、`store/metadata/ja/` のファイルから、Codemagic のワークフロー **wanchicchi store metadata (manual)** で App Store Connect に送れます（無料。ビルドしないので数分）。
手順は [store/metadata/README.md](../store/metadata/README.md)。テスト内容は「いちばん新しい処理済みのビルド」に入るので、TestFlight へのアップロードが App Store Connect で処理し終わってから実行してください。

## うまくいかないとき

- **署名の段階で「No matching profiles found」など**: 手順4のプロファイルが Codemagic に入っていないか、Bundle ID が違います
- **「Provisioning profile doesn't support the Push Notifications capability」など**: 手順2で Push Notifications にチェックしてから、手順4のプロファイルを作り直して（Apple の画面で「Edit」→ 保存）、Codemagic でもう一度 Fetch してください
- **ビルド番号の段階で「アプリがありません」**: 手順3の新規 App がまだか、Bundle ID が違います
- **アップロードで規約のエラー**: 手順1の未同意の規約を確認してください
- **「シミュレーターの通しテストに失敗したため、TestFlight には上げません」**: ログの「端末に残った落ちた理由」と、成果物 `artifacts/e2e/`（スクリーンショット・ログ・クラッシュレポート）を見てください
- **認証エラー（401 など）**: 手順6の連携の名前が違うか、キーが失効しています
