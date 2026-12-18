# わんちっち

3Dの子犬をむかえて、本当の時間でいっしょに暮らす犬の育成アプリ（iOS / Android）。

- **ターゲット**：犬を飼いたいけれど飼えない人／昔飼っていた犬との思い出をもう一度体験したい人
- **技術**：Expo SDK 58（React Native + TypeScript）、Expo Router、expo-notifications
- **状態**：1.0 のリリース準備中（手順は [docs/release-checklist.md](docs/release-checklist.md)）

## できること

| 画面 | 内容 |
|---|---|
| タイトル `/` | 大きな子犬の画像・ひとこと・「はじめる」だけ。規約への同意 |
| むかえる `/create` | 犬種をえらぶ（柴犬・トイプードル・ミニチュアダックスフンド。どれも3Dの専用モデル）→ なまえ。「写真から生成」は**開発中**として見せるだけで、選べない |
| おうち `/home` | 画面いっぱいの**3Dの部屋で子犬が自由に動く**。犬をタップでなでる・長押しでしつけ・床をタップで呼ぶ。左上に「ようす」（押すと意味と上げ方の説明）、いちばん足りないもののお知らせ（押すとそのお世話）、「お世話」から ごはん・おやつ・あそぶ・おさんぽ・おふろ・ねんね・しつけ・きせかえ。はじめての人には3ステップの案内 |
| おでかけ `/outing` | 公園・ドッグラン・海辺。においをかいで、おみやげを見つける |
| あそぶ `/play` | ミニゲーム、フォトコンテスト |
| ショップ `/shop` | ほね（アプリ内ポイント）で、おやつ・服・家具・ガチャ（実際のお金の支払いはまだつながない） |
| アルバム `/album` | 撮った写真、回数の記録、にっき、できたこと |
| せってい `/settings` | なまえ変更、成長をとめる、お知らせ、振動、お問い合わせ、利用規約、プライバシーポリシー、ライセンス、データ削除 |

### 設計上の判断

- **犬は3Dだけで見せる**：以前の「写真で見る」表示は、素材ごと削除した（`tests/breeds.test.ts` で、写真の表示に戻る道がないことを確かめている）。3Dが表示できない端末では、写真ではなく「もう一度よびだす」を出す。
- **画面は引き算**：3Dの上には枠をなるべく置かず、文字に薄いかげをつけて読ませる。角の丸みは控えめに（`src/lib/theme.ts` の `R`）。区切りは余白と細い線。
- **ボタンは最小限**：犬の画面に常にあるのは「お世話」「撮る」「ようす」「ほね」「メニュー」とタブだけ。なでる・呼ぶ・しつけは犬や床に直接さわって行う。
- **死なない・家出しない**：放置してもステータスが0で止まり、さみしがるだけ（不在48時間で減少は止まる）。
- **時間経過**：1時間ずつ計算し、夜（22時〜7時）は眠っているのでおなかの減りがゆるやかで、げんきが回復する。端末の時計を戻されても壊れない。
- **成長**：あかちゃん（0日）→ 子犬（2日）→ やんちゃ期（7日）→ おとな（21日）。「成長をとめる」で、いまの姿のまま暮らせる。
- **お知らせ**：アプリを閉じたときに最大4件だけ端末内で予約し、開いたら取り消す。夜（21時〜8時）は朝8時にずらす。
- **データ**：すべて端末内（AsyncStorage）。外部への送信なし。保存形式が変わっても `migrate()` で読み込める（前の版の写真の子は柴犬になる）。

## 3Dの子犬

リアルタイム3D（three.js / react-three-fiber、端末では expo-gl）で表示します。動画を再生するのではなく、骨格の入ったモデルをその場で動かすので、通信や生成の費用がかからず、お世話やタップに合わせて自由に反応します。

- モデル：子犬の写真から Higgsfield（Meshy）で3D化 → `scripts/dog3d/rig.py` で骨格と9種類の動き（待機・歩く・走る・おすわり・ふせ・寝る・食べる・しっぽ振り・ぶるぶる）を付けて `assets/models/<犬>.glb` に書き出す
- ふるまい：`src/three/brain.ts`（どこへ行くか・何をするかを決める純粋なロジック。テストあり）
- 描画：`src/three/DogWorld.tsx`（部屋・光と影・ボール・泡・カメラ）
- 部屋：`src/three/Room.tsx`（家具）、`src/three/textures.ts`（床板・布・壁などの質感をコードで生成）。犬は家具をよけて歩き、動きは1コマごとに床の高さに合わせてあるのでめり込まない
- 成長：`src/three/models.ts` の `growth()`。日齢に合わせて毎日少しずつ大きくなり（全長 約36cm → 約70cm）、頭が小さく足と胴が長いおとなの体つきに変わる
- 犬種：柴犬・トイプードル・ミニチュアダックスフンドの3種類。どれも子犬とおとなの専用モデル（作り方は [docs/breed-models.md](docs/breed-models.md)）。犬種ごとの大きさ・毛の長さ・体高は `src/three/models.ts` と `src/lib/breeds.ts`
- 犬種の紹介画像 `assets/breeds/{shiba,poodle,dachshund}.jpg` は写真風の画像（768px の正方形、同じような明るい部屋・同じ構図の子犬）。タイトル画面の `title.jpg` だけはアプリの3Dの犬を撮ったもの（`node scripts/render_breeds.cjs <web版のフォルダ>`）

```bash
pip install bpy   # Blender の Python モジュール
python3 -I scripts/dog3d/rig.py -- meshy.glb assets/models/shiba.glb
python3 -I scripts/dog3d/preview.py -- assets/models/shiba.glb /tmp/p idle,walk@5,sit side   # 動きの確認画像
```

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
  components/       Hud（ようす・お世話・タブ）, NeedsSheet（ようすの説明）, Coach（はじめての案内）, Sheets, ui, Puppy（ミニゲーム用の2Dの絵）, Lifecycle（通知の予約）
  content/          規約・ポリシー、ライセンス一覧
  lib/
    game.ts         育成ロジック（時間経過・お世話・成長・会いに来た日・保存データの移行）
    breeds.ts       むかえられる犬種
    needs.ts        「ようす」の説明と、いちばん足りないもの
    milestones.ts   できたこと
    reminders.ts    お知らせの予定（純粋関数）／ notify.ts が端末に予約
    store.tsx       子犬の状態と保存 ／ settings.tsx 設定
    config.ts       運営者名・お問い合わせ先（公開前に差し替え）
  three/            3Dの犬と部屋・おでかけ先
tests/              node:test によるテスト
docs/               リリース手順、ストア掲載文、売り方の案、規約
server/             写真解析 API（「思い出の子を再現」機能用。1.0 では使わない）
```

## 今後

- [ ] 思い出の子の写真から子犬を再現（`server/` と `src/lib/analyze.ts` に下地あり）
- [ ] アプリ内課金（[docs/monetization.md](docs/monetization.md)）
- [ ] AR（現実の部屋に呼ぶ）
- [ ] 鳴き声・効果音
- [ ] 複数頭の飼育、機種変更時の引き継ぎ（クラウドバックアップ）
