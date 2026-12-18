"""届いたモデル（骨なしの1メッシュ）の形から、rig.py の設定（骨の位置）を作る。

使い方（bpy が必要）:
    python3 -I scripts/dog3d/fit_bones.py -- <入力.glb> <出力.json> <全長m> <baby|adult> [long] [ears]

  long … 胴の長い犬（ダックスフンド）。背骨を1本足して（spine2）、胴がなめらかに曲がるようにする
  ears … 立ち耳の犬。耳の骨を付ける（たれ耳の犬は付けない）

rig.py と同じ向き・大きさ（全長 0.42 の単位）にそろえてから、
足先のかたまり（4本）・おなか・背中・鼻先・しっぽの位置を測って、柴犬と同じ名前の骨を置く。
置いた骨は preview.py の画像で必ず確かめる。
"""
import json
import math
import sys

import bpy
import numpy as np
from mathutils import Matrix

a = sys.argv[sys.argv.index("--") + 1 :]
SRC, OUT, LENGTH, STAGE = a[0], a[1], float(a[2]), a[3]
LONG = "long" in a[4:]
EARS = "ears" in a[4:]
HINT = np.array([0, -1])

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC)
mesh = [o for o in bpy.context.scene.objects if o.type == "MESH"][0]
mesh.data.transform(mesh.matrix_world)
V = np.array([v.co[:] for v in mesh.data.vertices])
xy = V[:, :2] - V[:, :2].mean(0)
w, vecs = np.linalg.eigh(np.cov(xy.T))
axis = vecs[:, np.argmax(w)]
if axis @ HINT < 0:
    axis = -axis
mesh.data.transform(Matrix.Rotation(math.radians(-90) - math.atan2(axis[1], axis[0]), 4, "Z"))
V = np.array([v.co[:] for v in mesh.data.vertices])
mn, mx = V.min(0), V.max(0)
s = 0.42 / (mx[1] - mn[1])
body = V[(V[:, 2] - mn[2]) * s > 0.12]
cx = (body[:, 0].min() + body[:, 0].max()) / 2
P = (V - np.array([cx, (mn[1] + mx[1]) / 2, mn[2]])) * s  # 全長 0.42 の単位。x 左右、y 前(-)後(+)、z 上

r = lambda v: round(float(v), 4)
pt = lambda *v: [r(x) for x in v]

# ---- 足先：床に近い頂点を、前後（y のいちばん大きなすき間）と左右（x の符号）で4つに分ける
floor = P[P[:, 2] < 0.018]
ys = np.sort(floor[:, 1])
gap = np.argmax(np.diff(ys))
y_split = (ys[gap] + ys[gap + 1]) / 2
feet = {}
for name, sel in (
    ("FR", (floor[:, 1] < y_split) & (floor[:, 0] > 0)),
    ("FL", (floor[:, 1] < y_split) & (floor[:, 0] <= 0)),
    ("HR", (floor[:, 1] >= y_split) & (floor[:, 0] > 0)),
    ("HL", (floor[:, 1] >= y_split) & (floor[:, 0] <= 0)),
):
    f = floor[sel]
    feet[name] = (np.median(f[:, 0]), np.median(f[:, 1]), f[:, 1].min(), f[:, 1].max())
yf = (feet["FR"][1] + feet["FL"][1]) / 2
yb = (feet["HR"][1] + feet["HL"][1]) / 2
print("feet", {k: tuple(round(x, 3) for x in v) for k, v in feet.items()})

# ---- おなか（足の間のいちばん低い所）と背中
mid = P[(P[:, 1] > yf + 0.25 * (yb - yf)) & (P[:, 1] < yb - 0.25 * (yb - yf)) & (np.abs(P[:, 0]) < 0.012)]
belly = mid[:, 2].min()
top_at = lambda y, d=0.012: P[(np.abs(P[:, 1] - y) < d) & (np.abs(P[:, 0]) < 0.03)][:, 2].max()
back_mid = top_at((yf + yb) / 2)
spz = lambda y: belly + 0.58 * (top_at(y) - belly)  # 背骨の高さ：おなかと背中の間の少し上
print("belly", round(belly, 3), "back", round(back_mid, 3))

# ---- 胴の骨（後ろから：hips → spine → [spine2] → chest）
y_hip = yb - 0.025
y_chest_end = yf + 0.005
n = 4 if LONG else 3
ys_b = np.linspace(y_hip, y_chest_end, n + 1)
zs_b = [spz(y) for y in ys_b]
names_b = ["hips", "spine", "spine2", "chest"] if LONG else ["hips", "spine", "chest"]
B = {"root": (pt(0, 0.02, 0), pt(0, -0.02, 0), None)}
parent = "root"
for i, nm in enumerate(names_b):
    B[nm] = (pt(0, ys_b[i], zs_b[i]), pt(0, ys_b[i + 1], zs_b[i + 1]), parent)
    parent = nm

# ---- 頭と首：鼻先と頭のてっぺん
front = P[P[:, 1] < yf - 0.01]
nose = front[np.argmin(front[:, 1])]
head_top = front[np.argmax(front[:, 2])]
hy = (nose[1] + head_top[1]) / 2 + 0.25 * (head_top[1] - nose[1])  # 頭の付け根は頭頂より少し後ろ
hy = max(hy, nose[1] + 0.05)
sl = P[np.abs(P[:, 1] - hy) < 0.008]
hz = (sl[:, 2].max() + nose[2]) / 2 + 0.01
chest_end = B[names_b[-1]][1]
B["neck"] = (chest_end, pt(0, hy, hz), names_b[-1])
B["head"] = (pt(0, hy, hz), pt(0, nose[1] + 0.008, nose[2] + 0.004), "neck")
print("nose", nose.round(3), "head_top", head_top.round(3))

# ---- しっぽ：おしりより後ろの頂点を、付け根から遠い順に3本に分ける
rear = P[(P[:, 1] > yb) & (P[:, 2] > belly)]
butt_y = np.percentile(rear[:, 1], 70)
tail_pts = P[(P[:, 1] > butt_y) & (P[:, 2] > belly + 0.3 * (spz(yb) - belly))]
base = np.array([0, butt_y - 0.01, spz(yb) + 0.012])
if len(tail_pts) > 30:
    d = np.linalg.norm(tail_pts - base, axis=1)
    tip = tail_pts[np.argmax(d)]
    seg = [base]
    for f in (1 / 3, 2 / 3):
        near = tail_pts[np.abs(d - f * d.max()) < 0.006]
        seg.append(near.mean(0) if len(near) else base + (tip - base) * f)
    seg.append(tip)
    seg[1][0] = seg[2][0] = 0
else:
    seg = [base, base + [0, 0.02, 0.02], base + [0, 0.035, 0.03], base + [0, 0.05, 0.03]]
for i, nm in enumerate(("tail1", "tail2", "tail3")):
    B[nm] = (pt(*seg[i]), pt(*seg[i + 1]), "hips" if i == 0 else f"tail{i}")

# ---- 足：付け根（胴の中）→ ひじ・ひざ → 手首・かかと → 足先
def leg(k, side, front_leg):
    x, y, ymin, ymax = feet[k]
    top = spz(yf if front_leg else yb) - 0.015
    h = top  # 足の長さのめやす
    toe = (ymin + 0.25 * (ymax - ymin)) if front_leg else (ymin + 0.2 * (ymax - ymin))
    if front_leg:
        j = [(x * 0.85, y - 0.012, top), (x, y - 0.004, 0.58 * h), (x, y, 0.18 * h), (x, toe - 0.012, 0.008)]
        nm = ("upperarm", "forearm", "hand")
        par = names_b[-1]
    else:
        j = [(x * 0.85, y - 0.03, top), (x, y - 0.01, 0.55 * h), (x, y + 0.022 * h / 0.19, 0.24 * h), (x, toe - 0.012, 0.008)]
        nm = ("thigh", "shin", "foot")
        par = "hips"
    for i in range(3):
        B[f"{nm[i]}.{side}"] = (pt(*j[i]), pt(*j[i + 1]), par if i == 0 else f"{nm[i - 1]}.{side}")


leg("FR", "R", True)
leg("FL", "L", True)
leg("HR", "R", False)
leg("HL", "L", False)

cfg = {
    "stage": STAGE,
    "length": LENGTH,
    "texture": 1024,
    "base_texture": 1024,
    "head_hint": [0, -1],
    "ears": EARS,
    # 足とそれ以外を分ける高さ、前足と後ろ足の境、右足と左足の境
    "belly": r(belly + 0.01),
    "mid_y": r((yf + yb) / 2),
    "right_x": [0, 0],
    "sit_pitch": 30 if LONG else 34,
    "bones": B,
}
json.dump(cfg, open(OUT, "w", encoding="utf-8"), ensure_ascii=False, indent=2)
np.save(OUT.replace(".json", ".npy"), P)
print("wrote", OUT)
