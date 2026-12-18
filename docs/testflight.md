# TestFlight に出す手順（Windows のまま、Mac なし）

ビルドと App Store Connect への送信は、Expo の EAS（クラウドの Mac）で行います。
パスワードや鍵は、ご自身の PC の画面（EAS の質問）か expo.dev の画面にだけ入力してください。チャットには貼らないでください。

アプリの ID（Bundle ID）は `jp.co.lidge.wanchicchi` です。App Store Connect にアプリを作ったあとは変えられません。

## 0. 事前に確認すること（ブラウザで）

1. Apple Developer Program が有効か（https://developer.apple.com/account）。期限切れなら更新
2. App Store Connect の「契約／税金／口座情報」で、未同意の規約がないか（あると送信で止まります）
3. Expo のアカウントを作る（無料、https://expo.dev/signup）

## 1. PC の準備（初回だけ）

1. Node.js の LTS 版を入れる（https://nodejs.org）
2. コマンドプロンプトで:

```bat
git clone https://github.com/ichinose-pixel/wanchicchi.git
cd wanchicchi
npm install
npx eas-cli@latest login
npx eas-cli@latest init
```

`init` で `app.json` に Expo のプロジェクトIDが入ります。この変更は GitHub に push してください（できなければ、こちらで入れます）。

## 2. ビルドして TestFlight へ送る

```bat
npx eas-cli@latest build --platform ios --profile production --auto-submit
```

途中の質問への答え方:

- Apple アカウントにログインするか → **Yes**。Apple ID・パスワード・2ファクタ認証のコードを入力
- チーム（会社のアカウント）の選択 → LIDGE株式会社のチーム
- 配布用の証明書・プロビジョニングプロファイル・プッシュ通知の鍵を作るか → すべて **Yes**（EAS が作って保管します）
- App Store Connect にアプリを作るか → **Yes**。名前「わんちっち」が使われていたら「わんちっち 子犬育成」など別名に

ビルドは EAS のクラウドで 20〜40 分ほどかかり、終わると自動で App Store Connect に送られます。届いてから Apple 側の処理に 10〜30 分ほどかかります。

Apple ID でのログインの代わりに、App Store Connect の API キー（権限「App Manager」）を expo.dev の「Credentials」に登録して使うこともできます。2ファクタ認証を毎回求められなくなります。

## 3. iPhone に入れる

1. App Store Connect → アプリ → TestFlight
2. 「内部テスト」のグループを作り、自分（と試してほしいチームの人）を追加する
3. iPhone に「TestFlight」アプリを入れ、届いた招待から「わんちっち」をインストール

社外の人に配る（外部テスト）場合は、Apple の簡単な審査（1日ほど）があります。

## 2回目以降

コードを更新したら、手順 2 のコマンドをもう一度実行するだけです。ビルド番号は自動で増えます。

## 補足

- Expo の無料プランでも iOS のビルドはできます（月の回数に上限あり。順番待ちで時間がかかることがあります）
- 実機の iPhone で動かすのは、この TestFlight 版がはじめてです。3D の表示や動きの重さで気になる点があれば教えてください
