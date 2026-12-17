"""段階ごとの rig.py 設定を作る（子犬の骨格を、おとなの体つきに伸ばし縮みさせる）。

使い方:
    python3 -I scripts/dog3d/stage_cfg.py            # shiba.json と shiba_adult.json を書き出す

骨の名前と親子関係は子犬と同じにする（アプリのふるまい brain.ts と動きを共通にするため）。
座標は「全長 0.42 にそろえた単位」で、rig.py が length に合わせて拡大する。
おとなのモデルが届いたら、preview.py で骨の位置を確かめ、ずれていれば shiba_adult.json の bones を直す。
"""
import json
import os

HERE = os.path.dirname(os.path.abspath(__file__))

# rig.py の既定値（柴犬の子犬、全長 42cm）。名前: (根元, 先端, 親)
PUPPY = {
    "root": ((0, 0.02, 0), (0, -0.02, 0), None),
    "hips": ((0, 0.15, 0.225), (0, 0.06, 0.235), "root"),
    "spine": ((0, 0.06, 0.235), (0, -0.01, 0.24), "hips"),
    "chest": ((0, -0.01, 0.24), (0, -0.07, 0.245), "spine"),
    "neck": ((0, -0.07, 0.245), (-0.008, -0.115, 0.285), "chest"),
    "head": ((-0.008, -0.115, 0.285), (-0.03, -0.205, 0.27), "neck"),
    "tail1": ((0, 0.17, 0.25), (0, 0.19, 0.30), "hips"),
    "tail2": ((0, 0.19, 0.30), (0, 0.165, 0.335), "tail1"),
    "tail3": ((0, 0.165, 0.335), (0, 0.115, 0.325), "tail2"),
    "upperarm.R": ((0.05, -0.055, 0.19), (0.06, -0.05, 0.11), "chest"),
    "forearm.R": ((0.06, -0.05, 0.11), (0.075, -0.055, 0.035), "upperarm.R"),
    "hand.R": ((0.075, -0.055, 0.035), (0.073, -0.10, 0.008), "forearm.R"),
    "upperarm.L": ((-0.025, -0.055, 0.19), (-0.02, -0.05, 0.11), "chest"),
    "forearm.L": ((-0.02, -0.05, 0.11), (-0.03, -0.052, 0.035), "upperarm.L"),
    "hand.L": ((-0.03, -0.052, 0.035), (-0.026, -0.10, 0.008), "forearm.L"),
    "thigh.R": ((0.045, 0.13, 0.19), (0.058, 0.15, 0.115), "hips"),
    "shin.R": ((0.058, 0.15, 0.115), (0.055, 0.185, 0.045), "thigh.R"),
    "foot.R": ((0.055, 0.185, 0.045), (0.062, 0.14, 0.008), "shin.R"),
    "thigh.L": ((-0.045, 0.13, 0.19), (-0.06, 0.15, 0.115), "hips"),
    "shin.L": ((-0.06, 0.15, 0.115), (-0.066, 0.17, 0.045), "thigh.L"),
    "foot.L": ((-0.066, 0.17, 0.045), (-0.076, 0.13, 0.008), "shin.L"),
}

# おとなの体つき（src/three/growth.ts の ADULT_SHAPE と同じ考え方）
HEAD = 0.8  # 頭は体に対して小さく
BODY = 1.14  # 胴は長く
LEG = 1.12  # 足は長く（体全体が高くなる）
HEAD_PARTS = {"head"}


def adult(b):
    neck_end = b["neck"][1]
    out = {}
    for name, (h, t, parent) in b.items():
        def f(p, part=name):
            x, y, z = p
            if part in HEAD_PARTS:
                # 頭は首の先（頭の付け根）を中心に小さくする
                nx, ny, nz = neck_end
                x, y, z = nx + (x - nx) * HEAD, ny + (y - ny) * HEAD, nz + (z - nz) * HEAD
            return (x, y * BODY, z * LEG)
        out[name] = (f(h), f(t), parent)
    # 鼻先からおしり（しっぽの付け根）までを 0.42 にそろえる
    front = min(min(h[1], t[1]) for h, t, _ in out.values())
    back = out["tail1"][0][1]
    s = (0.17 - (-0.205)) / (back - front)  # 子犬と同じ「鼻先〜しっぽの付け根」の長さに
    return {k: ([round(v * s, 4) for v in h], [round(v * s, 4) for v in t], p) for k, (h, t, p) in out.items()}


def write(name, cfg):
    path = os.path.join(HERE, name)
    with open(path, "w", encoding="utf-8") as f:
        json.dump(cfg, f, ensure_ascii=False, indent=2)
    print("wrote", path)


write("shiba.json", {"stage": "baby", "length": 0.42, "texture": 1024, "base_texture": 2048})
write(
    "shiba_adult.json",
    {
        "stage": "adult",
        "length": 0.70,
        "texture": 1024,
        "base_texture": 2048,
        # 耳はおとなの方が頭に対して大きく、ぴんと立つ
        "ear_height": 0.045,
        "ear_gap": 0.016,
        # おとなは座ったときに体を起こす角度が少し大きい
        "sit_pitch": 36,
        "bones": adult(PUPPY),
    },
)
