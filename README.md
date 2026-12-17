# わんちっち

写真のようにリアルな子犬をむかえて育てる、犬の育成アプリ（iOS / Android）。

- **ターゲット**：犬を飼いたいけれど飼えない人／昔飼っていた犬との思い出をもう一度体験したい人
- **技術**：Expo SDK 58（React Native + TypeScript）、Expo Router、expo-notifications
- **状態**：1.0 のリリース準備中（手順は [docs/release-checklist.md](docs/release-checklist.md)）

## できること

| 画面 | 内容 |
|---|---|
| はじめに `/` | コンセプト紹介、規約への同意 |
| むかえる `/create` | 生後2か月の子犬3匹（柴犬・トイプードル・ゴールデン）から選んで名前をつける。撮影・アップロードは不要 |
| おせわ `/home` | ごはん・おやつ（1日3回）・あそぶ・おさんぽ・おふろ・ねんね、写真をタップでなでる。お世話の場面の写真に切り替わる。4つのステータスが実時間で変化し、夜は眠くなる。できたことのお祝い、使い方の案内、お知らせの確認 |
| アルバム `/album` | 見た写真のコレクション、回数の記録、にっき、できたこと（17種） |
| せってい `/settings` | なまえ変更、成長をとめる、お知らせ、振動、お問い合わせ、利用規約、プライバシーポリシー、ライセンス、データ削除 |
| 規約 `/legal/*` | privacy / terms / licenses |

### 設計上の判断

- **死なない・家出しない**：放置してもステータスが0で止まり、さみしがるだけ（不在48時間で減少は止まる）。
- **時間経過**：1時間ずつ計算し、夜（22時〜7時）は眠っているのでおなかの減りがゆるやかで、げんきが回復する。端末の時計を戻されても壊れない。
- **成長**：あかちゃん（0日）→ 子犬（2日）→ やんちゃ期（7日）→ おとな（21日）。「成長をとめる」で、いまの姿のまま暮らせる。
- **お知らせ**：アプリを閉じたときに最大4件だけ端末内で予約し、開いたら取り消す。夜（21時〜8時）は朝8時にずらす。
- **データ**：すべて端末内（AsyncStorage）。外部への送信なし。保存形式が変わっても `migrate()` で読み込める。

## 子犬の写真

写真は Higgsfield（Nano Banana）で生成し、アプリに同梱します。生成の指示文は [docs/demo-dogs-prompt.md](docs/demo-dogs-prompt.md)。
1匹あたり、成長段階（子犬・やんちゃ期・おとな）× 場面（ごろごろ・ごはん・すやすや・おさんぽ など）の19枚です。

```bash
# label,url の CSV から取り込む（assets/dogs/ と src/media/dogs.generated.ts を作る）
python3 scripts/import_demo_dogs.py urls.csv
```

写真がまだない子は、イラスト（`src/components/Puppy.tsx`）で表示されます。

## 動かし方

```bash
npm install
npx expo start      # 通知を試すには development build（npx eas-cli@latest build --profile development）
npm test            # ゲームロジックのテスト
npm run typecheck
```

| コマンド | 内容 |
|---|---|
| `npm run icons` | アイコン一式を描き直す（`scripts/icon/`、Playwright が必要） |
| `npm run licenses` | ライセンス一覧を作り直す |
| `npm run legal` | アプリ内の規約から `docs/privacy.md` `docs/terms.md` を作る |

## 構成

```
src/
  app/              画面（Expo Router）
  components/       PhotoStage（写真の表示）, Puppy（イラスト）, Screen・ui（部品）, Lifecycle（通知の予約）
  content/          規約・ポリシー、ライセンス一覧
  lib/
    game.ts         育成ロジック（時間経過・お世話・成長・会いに来た日・保存データの移行）
    milestones.ts   できたこと
    reminders.ts    お知らせの予定（純粋関数）／ notify.ts が端末に予約
    store.tsx       子犬の状態と保存 ／ settings.tsx 設定
    config.ts       運営者名・お問い合わせ先（公開前に差し替え）
  media/            子犬の写真の一覧と選び方
tests/              node:test によるテスト
docs/               リリース手順、ストア掲載文、売り方の案、写真生成の指示文、規約
server/             写真解析 API（「思い出の子を再現」機能用。1.0 では使わない）
```

## 今後

- [ ] 思い出の子の写真から子犬を再現（`server/` と `src/lib/analyze.ts` に下地あり）
- [ ] アプリ内課金（[docs/monetization.md](docs/monetization.md)）
- [ ] 鳴き声・効果音、短い動画、着せ替え
- [ ] 複数頭の飼育、機種変更時の引き継ぎ（クラウドバックアップ）
