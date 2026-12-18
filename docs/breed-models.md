# 犬種の3Dモデル：作り方

## 流れ

1. **元の画像**：Higgsfield で、その犬種・その段階の犬の全身の画像を1枚作る（1匹・4本足で立つ・真横か斜め前・口を閉じる・しっぽが見える・無地の背景）
2. **3D化**：Higgsfield の 3D 生成で、骨なしの1メッシュの GLB にする（原点中心）
3. **骨の位置**：`scripts/dog3d/fit_bones.py` が、モデルの形（足先の4つのかたまり・おなか・背中・鼻先・しっぽ）を測って、柴犬と同じ名前の骨を置く。設定は `scripts/dog3d/<犬種>.json`（子犬）と `<犬種>_adult.json`（おとな）
4. **骨と動き**：`scripts/dog3d/rig.py` が、肌の重み付けと9つの動き（待機・歩く・走る・おすわり・ふせ・寝る・食べる・しっぽ振り・ぶるぶる）を付けて `assets/models/<犬種>.glb`、`<犬種>_adult.glb` に書き出す。発光の模様は外し、模様の画像は 1024px にする
5. **確かめる**：`scripts/dog3d/preview.py` で動きごとの画像を出して見る
6. **アプリ**：`src/three/models.ts` に登録する。毛は短い毛の殻をアプリ側で重ねる（`fur` で長さを犬種ごとに。`0` なら重ねず、短毛らしいつやにする）。首輪・バンダナは首を輪切りにして太さを測るので、首の骨の長さが違う犬種でも首に合う（`src/three/outfit3d.ts`）。大きさは `scale`（柴犬を 1 とした全長の比）、背くらべの体高は `src/lib/breeds.ts` の `height`

```bash
pip install bpy
python3 -I scripts/dog3d/fit_bones.py -- dachshund_src.glb scripts/dog3d/dachshund.json 0.38 baby long
python3 -I scripts/dog3d/rig.py -- dachshund_src.glb assets/models/dachshund.glb scripts/dog3d/dachshund.json
python3 -I scripts/dog3d/preview.py -- assets/models/dachshund.glb /tmp/p idle,walk@6,sit,lie persp
node scripts/render_breeds.cjs <web版のフォルダ>   # タイトル画面の画像を撮り直す
```

`long` は胴の長い犬（背骨を1本足す：`spine2`）。`ears` は立ち耳の犬（耳の骨を付ける。たれ耳の犬には付けない）。

## いまのモデル

| 犬種 | 子犬 | おとな | 大きさ（柴犬=1） | 体高（柴犬=1） | 備考 |
|---|---|---|---|---|---|
| 柴犬 | shiba.glb | shiba_adult.glb | 1 | 1 | 立ち耳 |
| トイプードル | poodle.glb | poodle_adult.glb | 0.66 | 0.68 | アプリコット、たれ耳 |
| ミニチュアダックスフンド | dachshund.glb | dachshund_adult.glb | 0.83 | 0.55 | ブラック＆タンの短毛（毛の殻なし）、背骨を1本多く。おとなのしっぽは実物より短め |

## スクリーンショット（3犬種 × 子犬／成犬）

![3犬種の子犬と成犬](breeds-3d.jpg)
