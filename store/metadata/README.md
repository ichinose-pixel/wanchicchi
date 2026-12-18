# ストアの文言（App Store Connect に送るもの）

ここにある文言を、Codemagic のワークフロー **wanchicchi store metadata (manual)**（`codemagic.yaml` の `store-metadata`）が、App Store Connect API で App Store Connect に送ります。
認証には、Codemagic に登録済みの App Store Connect 連携（`Codemagic hamudoku`）を使います。キーの値はこのリポジトリにもログにも出ません。

費用はかかりません。App Store Connect API は無料で、ワークフローはビルドをしないので、Codemagic の個人の無料枠（macOS M2 月250分）を1回あたり数分しか使いません。
（無料枠は個人アカウントのものです。Codemagic の「Team」でビルドすると無料枠が使えず課金されるので、hamudoku と同じ個人アカウントのアプリとして追加してください。）

## ファイル（日本語: `ja/`）

| ファイル | App Store Connect の項目 | 文字数 | 変えられるとき |
|---|---|---|---|
| `name.txt` | App 名 | 2〜30 | 審査に出す前（App 情報が編集できるとき） |
| `subtitle.txt` | サブタイトル | 30 | 同上 |
| `privacy_policy_url.txt` | プライバシーポリシー URL | — | 同上 |
| `promotional_text.txt` | プロモーション用テキスト | 170 | いつでも（配信中でも） |
| `description.txt` | 概要 | 10〜4000 | 編集中のバージョンがあるとき |
| `keywords.txt` | キーワード（カンマ区切り、1行） | 100 | 同上 |
| `support_url.txt` | サポート URL | — | 同上 |
| `marketing_url.txt` | マーケティング URL（任意） | — | 同上 |
| `whats_new.txt` | このバージョンの新機能 | 4000 | 同上（**最初のバージョンでは空のまま**にする） |
| `testflight/beta_description.txt` | TestFlight: ベータ版 App の説明 | 4000 | いつでも |
| `testflight/test_notes.txt` | TestFlight: テスト内容 | 4000 | いつでも（**いちばん新しい処理済みのビルド**に入る） |

決まり:

- **空のファイル、または「【仮】」を含むファイルは送りません**（App Store Connect のいまの値をそのまま残します）。仕上がったものから【仮】を消してください
- URL は `https://` で始める。1行の項目（App 名・サブタイトル・キーワード）は改行しない
- 文字数は `npm test` でも確かめます（多すぎるとテストが失敗します）
- フィードバック用のメールアドレスなど個人の連絡先は、公開リポジトリなのでここには置かず、App Store Connect の画面で入れてください
- スクリーンショット・カテゴリ・年齢区分・App のプライバシーは対象外です（画面で設定）

## 送り方

1. 文言を直して `main` に反映する
2. Codemagic → wanchicchi →「Start new build」→ ブランチ `main`、ワークフロー **wanchicchi store metadata (manual)**
3. まず `apply` を **false** のまま実行すると、何が変わるかがログに出ます（送りません）
4. よければ `apply` を **true** にして、もう一度実行すると送られます

手元で文字数だけ確かめる: `python3 scripts/store/asc_metadata.py --check`
