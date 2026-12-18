# TestFlight に出す手順（GitHub Actions + EAS、Mac なし）

ビルドと App Store Connect への送信は、GitHub Actions から Expo の EAS（クラウドの Mac）で、質問なしで行います。
Apple へのログインは App Store Connect の **API キー**で行うので、Apple ID のパスワードや2ファクタ認証は使いません。

| 項目 | 値 |
|---|---|
| Apple Developer | 一ノ瀬さんの個人名義（個人チーム） |
| Team ID | `Q632QFMNAP`（hamudoku と同じチーム） |
| アプリのID（Bundle ID / Android の package） | `jp.ichinose.wanchicchi`（App Store Connect にアプリを作ると変えられません） |
| ワークフロー | `.github/workflows/testflight.yml`（手動実行のみ） |

> **秘密の値（.p8 の中身、各トークン）は、GitHub の Secrets と expo.dev / Apple の画面にだけ入力してください。チャットやイシュー、コミットには貼らないでください。**
> このリポジトリは公開なので、ワークフローも値をログに出さない作りにしています。

## 本人がブラウザで行うこと

### 1. 未同意の規約がないか確認する（送信で止まる原因になります）

1. https://developer.apple.com/account を開く。上部に「Program License Agreement に同意してください」などの帯が出ていたら、内容を確認して同意する
2. https://appstoreconnect.apple.com →「ビジネス」（旧「契約／税金／口座情報」）を開き、「有効」になっていない契約や、同意待ちの規約がないか確認する（無料アプリなら「無料 App」の契約が有効であれば足ります）
3. Apple Developer Program の有効期限が切れていないか（切れていれば更新）

### 2. Identifiers に Bundle ID を登録する

1. https://developer.apple.com/account/resources/identifiers/list → 「＋」
2. 「App IDs」→「App」→ 続ける
3. Description: `わんちっち`、Bundle ID: **Explicit** で `jp.ichinose.wanchicchi`
4. Capabilities で **Push Notifications** にチェック（お知らせ機能のため。入れ忘れても EAS がビルド時にそろえます）
5. 登録

### 3. App Store Connect に新規 App を作る

1. https://appstoreconnect.apple.com/apps →「＋」→「新規 App」
2. プラットフォーム: iOS／名前: `わんちっち`（使われていたら「わんちっち 子犬育成」など）／プライマリ言語: 日本語／バンドルID: `jp.ichinose.wanchicchi`／SKU: `wanchicchi`（自由な英数字）／ユーザアクセス: フルアクセス
3. 作成後、「App 情報」の **Apple ID**（10桁ほどの数字）を控えて、こちらに伝えてください。`eas.json` の `ascAppId` に入れます（この数字は秘密ではありません）

### 4. App Store Connect の API キーを発行する

1. App Store Connect →「ユーザとアクセス」→「統合」→「App Store Connect API」→ **「チームキー」**
   - 初めてのときは「アクセスをリクエスト」が出るので、規約を確認して申請する
   - 「個別キー」ではなく **チームキー** を作ってください（個別キーには Issuer ID がなく、EAS が証明書を作れません）
2. 「＋」（API キーを生成）→ 名前: `EAS wanchicchi` など／アクセス: **Admin**
3. 次の3つを控える
   - **.p8 ファイル**（「API キーをダウンロード」。**1回しかダウンロードできません**）
   - **キー ID**（例: `AB12CD34EF`）
   - **Issuer ID**（キー一覧の上にある UUID）
4. .p8 は GitHub に登録したら、パスワード管理ソフトなど安全な場所に保管し、ダウンロードフォルダからは消してください

### 5. Expo のトークンを発行する

1. Expo のアカウントがなければ作る（無料、https://expo.dev/signup）
2. https://expo.dev → 右上のアカウント →「Account settings」→「Access tokens」→「Create token」
3. 名前: `github-actions-wanchicchi` など。表示されたトークンを控える（画面を閉じると二度と見られません）

### 6. GitHub の Secrets に登録する

https://github.com/ichinose-pixel/wanchicchi/settings/secrets/actions →「New repository secret」で4つ登録します。

| Name | Secret に入れるもの |
|---|---|
| `EXPO_TOKEN` | 手順5のトークン |
| `ASC_API_KEY_P8` | 手順4の .p8 ファイルの**中身**（メモ帳で開き、`-----BEGIN PRIVATE KEY-----` の行から `-----END PRIVATE KEY-----` の行まで全部） |
| `ASC_KEY_ID` | 手順4のキー ID |
| `ASC_ISSUER_ID` | 手順4の Issuer ID |

登録した値は GitHub の画面でも二度と表示されません（上書きはできます）。

## ビルドして TestFlight へ送る

`eas.json` に `ascAppId` が入ったら:

1. https://github.com/ichinose-pixel/wanchicchi/actions/workflows/testflight.yml を開く
2. 「Run workflow」→ ブランチ `main`、「ビルド後に TestFlight へ送る」にチェック →「Run workflow」
3. 30〜60分ほどで終わります（EAS の順番待ち＋ビルド＋送信）。そのあと Apple 側の処理に 10〜30 分ほどかかります

`ascAppId` がまだ入っていないときは、ビルドだけ行い、送信はしません（警告が出ます）。

### ワークフローがしていること

1. Secrets がそろっているか確認（値は出さない）
2. .p8 の中身を、ランナーの一時フォルダ（リポジトリの外）にファイルとして書き出す。最後に必ず消す
3. `eas init --non-interactive --force` で Expo のプロジェクトを登録（2回目からは紐づけるだけ）
4. `eas credentials:configure-build` で配布用証明書とプロビジョニングプロファイルを用意（下の「確認結果」を参照。2回目からは何もしない）
5. `eas build --platform ios --profile production --non-interactive --auto-submit` でビルドし、終わったら TestFlight へ送る

個人チームの指定は、ワークフローの `EXPO_APPLE_TEAM_ID=Q632QFMNAP` / `EXPO_APPLE_TEAM_TYPE=INDIVIDUAL` と、`eas.json` の `appleTeamId` で行っています。
`eas.json` の `ascApiKeyPath` などに書いてある `$EXPO_ASC_...` は、ワークフローの中で環境変数から入ります（ファイルに値は書きません）。

### 確認結果: Admin の API キーだけで、EAS は配布用証明書を対話なしで作れるか

**`eas build --non-interactive` だけでは作れません**（eas-cli 28.5.0 のソースで確認）。

- API キーの権限の問題ではありません。Admin なら Apple 側の権限は足ります
- eas-cli は非対話モードのとき、EAS に配布用証明書が保存されていなければ作らずに「Credentials are not set up. Run this command again in interactive mode.」で止まります（プロビジョニングプロファイルは API キーがあれば非対話でも作りますが、証明書は作りません）
- 対話モードの `eas credentials:configure-build` なら、API キー（環境変数 `EXPO_ASC_API_KEY_PATH` / `EXPO_ASC_KEY_ID` / `EXPO_ASC_ISSUER_ID`）だけで証明書を作れます。聞かれるのは「新しく作りますか」「再利用しますか」の確認だけです

そこでワークフローでは、`scripts/ci/eas_ios_credentials.py` がこのコマンドを疑似端末で動かし、決まった確認にだけ yes と答えます。想定外の質問が出たら答えずに止め、何を聞かれたかをログに出します。

止まったときによくある原因:

- **「Select certificates to revoke.」で止まった**: 個人チームの配布用証明書が上限（hamudoku などで作ったもの）に達しています。https://developer.apple.com/account/resources/certificates/list で使っていない「Distribution」の証明書を失効させてから、もう一度実行してください（App Store 配信済みのアプリには影響しません）
- **「Apple Team Type」や「Issuer ID」を聞かれた**: Secrets の `ASC_ISSUER_ID` が空か、個別キーを登録しています。チームキーを登録し直してください
- **認証エラー（401 など）**: キー ID・Issuer ID・.p8 の組み合わせが合っていないか、キーが失効しています

どうしても通らないときは、Windows の PC で一度だけ次を実行しても同じ結果になります（質問には Enter で答えます。.p8 は PC 上のファイルを指定）。

```bat
set EXPO_ASC_API_KEY_PATH=C:\path\to\AuthKey_XXXXXXXXXX.p8
set EXPO_ASC_KEY_ID=（キー ID）
set EXPO_ASC_ISSUER_ID=（Issuer ID）
set EXPO_APPLE_TEAM_ID=Q632QFMNAP
set EXPO_APPLE_TEAM_TYPE=INDIVIDUAL
npx eas-cli@latest login
npx eas-cli@latest credentials:configure-build --platform ios --profile production
```

## iPhone に入れる

1. App Store Connect → アプリ → TestFlight
2. 「内部テスト」のグループを作り、自分（と試してほしい人）を追加する
3. iPhone に「TestFlight」アプリを入れ、届いた招待から「わんちっち」をインストール

社外の人に配る（外部テスト）場合は、Apple の簡単な審査（1日ほど）があります。

## 2回目以降

コードを `main` に反映したら、Actions から「Run workflow」をもう一度押すだけです。ビルド番号は EAS が自動で増やします。

## 補足

- Expo の無料プランでも iOS のビルドはできます（月の回数に上限あり。順番待ちで時間がかかることがあります）
- Expo のプロジェクトIDはワークフローの中で毎回 `app.json` に入れています（コミットはしません）。固定したいときは、最初の実行のログの「EAS project ID」を `app.json` の `expo.extra.eas.projectId` に入れてコミットしてください
- `.p8` が漏れたかもしれないときは、App Store Connect の「App Store Connect API」でそのキーを**失効**させ、新しいキーを作って Secrets を上書きしてください。Expo のトークンも expo.dev で削除して作り直せます
