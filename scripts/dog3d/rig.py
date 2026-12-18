"""3Dの子犬（Meshy で生成した GLB）に骨格と動きを付けて、アプリ用の GLB にする。

使い方（Blender の Python モジュール bpy が必要: pip install bpy）:
    python3 -I scripts/dog3d/rig.py -- <入力.glb> <出力.glb> [設定.json]

設定（JSON、省略可）で犬ごとの骨の位置を調整できる。既定値は柴犬の子犬（scripts/dog3d/shiba.json）。
ほかの犬種の骨の位置は scripts/dog3d/fit_bones.py でモデルの形から作る（胴の長い犬は背骨 spine2 を足す）。
段階ごとの設定（おとなは shiba_adult.json、全長 0.70m）は scripts/dog3d/stage_cfg.py で作る。
骨の名前と動きはどの段階も同じなので、アプリのふるまい（src/three/brain.ts）は共通。

出力に入る動き（src/three/brain.ts の Clip と同じ名前）:
    idle walk run sit lie sleep eat wag shake
"""
import json
import math
import sys

import bpy
import numpy as np
from mathutils import Euler, Matrix, Quaternion, Vector

args = sys.argv[sys.argv.index("--") + 1 :]
SRC, OUT = args[0], args[1]
CFG = json.load(open(args[2])) if len(args) > 2 else {}

LENGTH = CFG.get("length", 0.42)  # 鼻先からおしりまで（メートル）
TEX = CFG.get("texture", 1024)  # テクスチャの一辺
FPS = 30


# ---------------------------------------------------------------- 読み込みと向きの正規化
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC)
mesh = [o for o in bpy.context.scene.objects if o.type == "MESH"][0]
mesh.name = "Dog"
mesh.data.transform(mesh.matrix_world)
mesh.matrix_world = Matrix.Identity(4)

V = np.array([v.co[:] for v in mesh.data.vertices])
xy = V[:, :2] - V[:, :2].mean(0)
w, vecs = np.linalg.eigh(np.cov(xy.T))
axis = vecs[:, np.argmax(w)]
hint = np.array(CFG.get("head_hint", [1, -1]))  # 頭がある向きのおおよそ（生成時の向き）
if axis @ hint < 0:
    axis = -axis
# 頭を Blender の -Y（glTF の +Z、three.js でカメラの方）へ向ける
mesh.data.transform(Matrix.Rotation(math.radians(-90) - math.atan2(axis[1], axis[0]), 4, "Z"))
V = np.array([v.co[:] for v in mesh.data.vertices])
mn, mx = V.min(0), V.max(0)
s = LENGTH / (mx[1] - mn[1])
body = V[(V[:, 2] - mn[2]) * s > 0.12 * LENGTH / 0.42]  # 足を除いた胴の中心で左右をそろえる
cx = (body[:, 0].min() + body[:, 0].max()) / 2
mesh.data.transform(Matrix.Scale(s, 4) @ Matrix.Translation((-cx, -(mn[1] + mx[1]) / 2, -mn[2])))
mesh.data.update()

# 読み込んだ形は、模様の継ぎ目（UV の切れ目）で頂点が分かれていて、そこで面の向きと重みが途切れて角ばって見える。
# 同じ位置の頂点をつなぎ直し（模様の割り当てはそのまま）、なめらかな陰影にする
import bmesh  # noqa: E402

bm = bmesh.new()
bm.from_mesh(mesh.data)
before_v = len(bm.verts)
bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
bm.to_mesh(mesh.data)
bm.free()
for poly in mesh.data.polygons:
    poly.use_smooth = True
mesh.data.update()
print("merged verts", before_v, "->", len(mesh.data.vertices))

# ---------------------------------------------------------------- テクスチャを軽くする
# 毛の色（ベースカラー）は細かさが見た目を決めるので大きめに残し、ほかは軽くする
base_imgs = set()
for mat in mesh.data.materials:
    if mat and mat.use_nodes:
        for node in mat.node_tree.nodes:
            if node.type == "BSDF_PRINCIPLED":
                for link in node.inputs["Base Color"].links:
                    if link.from_node.type == "TEX_IMAGE":
                        base_imgs.add(link.from_node.image.name)
# 発光（emissive）の模様が入っていると白っぽく浮いて見えるので外す
for mat in mesh.data.materials:
    if mat and mat.use_nodes:
        for node in mat.node_tree.nodes:
            if node.type == "BSDF_PRINCIPLED":
                for link in list(node.inputs["Emission Color"].links):
                    mat.node_tree.links.remove(link)
                node.inputs["Emission Color"].default_value = (0, 0, 0, 1)
                node.inputs["Emission Strength"].default_value = 0.0
for img in list(bpy.data.images):
    if img.users == 0:
        bpy.data.images.remove(img)
for img in bpy.data.images:
    limit = CFG.get("base_texture", 2048) if img.name in base_imgs else TEX
    if img.size[0] > limit:
        img.scale(limit, limit)


# ---------------------------------------------------------------- 骨格
k = LENGTH / 0.42  # 柴犬の子犬（全長 42cm）を基準にした倍率
def P(x, y, z):
    return Vector((x * k, y * k, z * k))


B = CFG.get("bones") or {
    # 名前: (根元, 先端, 親)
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

# 耳：頭のいちばん上の左右のかたまりを探して、付け根から先へ骨を通す（たれ耳の犬種は ears: false で付けない）
if "ear.L" not in B and CFG.get("ears", True):
    pts = np.array([v.co[:] for v in mesh.data.vertices]) / k
    head = pts[pts[:, 1] < -0.10]
    top = head[head[:, 2] > head[:, 2].max() - CFG.get("ear_height", 0.05)]
    mid = (head[:, 0].min() + head[:, 0].max()) / 2
    gap = CFG.get("ear_gap", 0.018)
    for side, sel in (("L", top[:, 0] < mid - gap), ("R", top[:, 0] > mid + gap)):
        ear = top[sel]
        if len(ear) < 20:
            continue
        tip = ear[np.argmax(ear[:, 2])]
        base_z = ear[:, 2].min()
        base = ear[ear[:, 2] < base_z + 0.012].mean(0)
        B["ear." + side] = (tuple(base), tuple(tip), "head")
        print("ear", side, base.round(3), tip.round(3))

arm_data = bpy.data.armatures.new("DogRig")
rig = bpy.data.objects.new("DogRig", arm_data)
bpy.context.scene.collection.objects.link(rig)
bpy.context.view_layer.objects.active = rig
bpy.ops.object.mode_set(mode="EDIT")
for name, (head, tail, parent) in B.items():
    eb = arm_data.edit_bones.new(name)
    eb.head, eb.tail = P(*head), P(*tail)
    eb.roll = 0
for name, (_, _, parent) in B.items():
    if parent:
        eb = arm_data.edit_bones[name]
        eb.parent = arm_data.edit_bones[parent]
        eb.use_connect = (eb.head - eb.parent.tail).length < 1e-4
bpy.ops.object.mode_set(mode="OBJECT")
arm_data.bones["root"].use_deform = False


# ---------------------------------------------------------------- 肌（どの頂点がどの骨で動くか）
def seg_dist(p, a, b):
    ab = b - a
    t = np.clip(((p - a) @ ab) / (ab @ ab), 0, 1)
    return np.linalg.norm(p - (a + np.outer(t, ab)), axis=1)


def skin_by_regions():
    """足は胴の下の柱ごと、胴・首・頭・しっぽは近さで重みを付ける（自動の重み付けが失敗したとき用）"""
    pts = np.array([v.co[:] for v in mesh.data.vertices])
    names = [n for n in B if n != "root"]
    D = np.stack([seg_dist(pts, np.array(P(*B[n][0])), np.array(P(*B[n][1]))) for n in names], 1)
    belly = CFG.get("belly", 0.125) * k  # これより下は足
    leg = np.array([("arm" in n or "fore" in n or "hand" in n or "thigh" in n or "shin" in n or "foot" in n) for n in names])
    front = np.array([("arm" in n or "fore" in n or "hand" in n) for n in names])
    right = np.array([n.endswith(".R") for n in names])
    ear = np.array([n.startswith("ear.") for n in names])
    ear_base_z = min((B[n][0][2] for n in names if n.startswith("ear.")), default=9) * k
    mid_y = CFG.get("mid_y", 0.05) * k  # これより前は前足
    for i, p in enumerate(pts):
        d = D[i].copy()
        if p[2] < ear_base_z - 0.004 * k or p[1] > -0.09 * k:
            d[ear] = np.inf  # 耳の骨は頭の上の耳だけを動かす
        if p[2] < belly:  # 胴より下は足だけ。前後・左右で足を決める
            is_front = p[1] < mid_y
            rx = CFG.get("right_x", [0.025, -0.005])  # 右足と左足の境（前・後ろ）
            is_right = p[0] > (rx[0] if is_front else rx[1]) * k
            allow = leg & (front == is_front) & (right == is_right)
            d[~allow] = np.inf
        elif p[2] < belly + 0.05 * k:
            d[leg] *= 1.6  # 付け根は胴と混ぜる
        else:
            d[leg] *= 3.0
        D[i] = d
    # いちばん近い骨との差で重みを決める（どの骨からも遠い頂点が取り残されないように）
    Dm = D.min(1, keepdims=True)
    W = np.exp(-(((D - Dm) / (0.018 * k)) ** 2))
    W[~np.isfinite(D)] = 0
    W /= W.sum(1, keepdims=True) + 1e-9
    # 重みをとなりの頂点となじませる（関節のまわりが折れ曲がらず、肉が自然に伸び縮みするように）。耳はくっきり分けたまま
    edges = np.array([e.vertices[:] for e in mesh.data.edges])
    deg = np.bincount(edges.ravel(), minlength=len(pts)).astype(float)
    keep = W[:, ear].copy()
    for _ in range(CFG.get("smooth_repeat", 8)):
        acc = np.zeros_like(W)
        np.add.at(acc, edges[:, 0], W[edges[:, 1]])
        np.add.at(acc, edges[:, 1], W[edges[:, 0]])
        W = 0.5 * W + 0.5 * acc / np.maximum(deg, 1)[:, None]
        W[:, ear] = keep
        W /= W.sum(1, keepdims=True) + 1e-9
    for n in names:
        mesh.vertex_groups.new(name=n)
    for i in range(len(pts)):
        top = np.argsort(-W[i])[:4]
        tot = W[i, top].sum()
        for j in top:
            if W[i, j] > 0.01:
                mesh.vertex_groups[names[j]].add([i], float(W[i, j] / tot), "REPLACE")


skin_by_regions()

mod = mesh.modifiers.new("Armature", "ARMATURE")
mod.object = rig
mesh.parent = rig


# ---------------------------------------------------------------- 動き
rig.rotation_mode = "XYZ"
pb = rig.pose.bones
for b in pb:
    b.rotation_mode = "QUATERNION"
REST = {b.name: b.bone.matrix_local.to_3x3() for b in pb}
X, Y, Z = Vector((1, 0, 0)), Vector((0, 1, 0)), Vector((0, 0, 1))


def rot(name, deg_x=0.0, deg_y=0.0, deg_z=0.0):
    """世界の軸まわりの回転（度）を、骨の向きに直して返す。x: 前後に振る（＋で先端が前＝-Y へ）、z: 左右"""
    q = Quaternion()
    m = REST[name]
    for axis, deg in ((X, -deg_x), (Y, deg_y), (Z, deg_z)):
        if deg:
            q = Quaternion((m.inverted() @ axis).normalized(), math.radians(deg)) @ q
    return q


def lowest_point():
    """いまの姿勢で、体のいちばん低い所の高さ（床にめり込んでいないかを見る）"""
    dg = bpy.context.evaluated_depsgraph_get()
    ev = mesh.evaluated_get(dg)
    m = ev.to_mesh()
    co = np.empty(len(m.vertices) * 3)
    m.vertices.foreach_get("co", co)
    ev.to_mesh_clear()
    return co[2::3].min()


def pose(frame, spec, loc=None, ground=True):
    """spec: {骨: (x, y, z) 度}。指定のない骨は休み姿勢。
    ground=True なら、体のいちばん低い所がちょうど床（高さ0）に来るよう上下を合わせる"""
    for b in pb:
        b.rotation_quaternion = rot(b.name, *spec.get(b.name, (0, 0, 0)))
        b.keyframe_insert("rotation_quaternion", frame=frame)
    # root は骨の向き（-Y 方向）で動くので、世界座標の (x, y, z) を骨の座標に直す
    world = Vector(loc or (0, 0, 0)) * k
    pb["root"].location = REST["root"].inverted() @ world
    pb["root"].keyframe_insert("location", frame=frame)
    if ground:
        bpy.context.scene.frame_set(frame)
        world.z -= lowest_point()
        pb["root"].location = REST["root"].inverted() @ world
        pb["root"].keyframe_insert("location", frame=frame)


def action(name, frames, cyclic=True):
    """frames: [(時刻 秒, spec, root の移動)]。上下は自動で床に合わせる"""
    act = bpy.data.actions.new(name)
    rig.animation_data_create()
    rig.animation_data.action = act
    for t, spec, loc in frames:
        ear = EARS.get(name)
        pose(1 + round(t * FPS), {**ear(t), **spec} if ear else spec, loc)
    for fc in getattr(act, "fcurves", []) or []:
        if cyclic:
            fc.modifiers.new("CYCLES")
    act.use_fake_user = True
    track = rig.animation_data.nla_tracks.new()
    track.name = name
    track.strips.new(name, 1, act)
    rig.animation_data.action = None
    return act


def legs(fr, fl, hr, hl, bend=None):
    """各足の前後の振り（度、＋で前）。bend は {足: ひざの曲げ}"""
    bend = bend or {}
    out = {}
    for side, (u, f, h), swing in (
        (".R", ("upperarm", "forearm", "hand"), fr),
        (".L", ("upperarm", "forearm", "hand"), fl),
    ):
        b = bend.get("F" + side, 0)
        out[u + side] = (swing, 0, 0)
        out[f + side] = (-b, 0, 0)
        out[h + side] = (b * 0.6, 0, 0)
    for side, (u, f, h), swing in ((".R", ("thigh", "shin", "foot"), hr), (".L", ("thigh", "shin", "foot"), hl)):
        b = bend.get("H" + side, 0)
        out[u + side] = (swing, 0, 0)
        out[f + side] = (-b, 0, 0)
        out[h + side] = (b * 0.6, 0, 0)
    return out


def merge(*specs):
    out = {}
    for s_ in specs:
        out.update(s_)
    return out


def ears(back=0.0, twitch=0.0, t=0.0, hz=0.25):
    """耳：back で後ろへ倒す（度）。twitch はときどきピクッと動かす大きさ"""
    tw = twitch * max(0.0, math.sin(2 * math.pi * hz * t)) ** 12
    return {"ear.L": (-back - tw, 0, 6 * tw / max(twitch, 1)), "ear.R": (-back, 0, 0)}


# 動きごとの耳（動きの指定に耳がなければ、これを使う）
EARS = {
    "idle": lambda t: ears(0, 22, t, 0.25),
    "walk": lambda t: ears(6),
    "run": lambda t: ears(30),
    "sit": lambda t: ears(0, 18, t, 1 / 3),
    "lie": lambda t: ears(8, 15, t, 0.25),
    "sleep": lambda t: ears(28),
    "eat": lambda t: ears(10),
    "wag": lambda t: ears(22),
    "shake": lambda t: ears(10 + 25 * math.sin(2 * math.pi * 6 * t)),
    "paw": lambda t: ears(12),
    "bow": lambda t: ears(18),
}


def wag(t, amp=20, hz=1.2):
    a = amp * math.sin(2 * math.pi * hz * t)
    return {"tail1": (0, 0, a), "tail2": (0, 0, a * 0.6), "tail3": (0, 0, a * 0.4)}


def series(dur, n, fn):
    return [(dur * i / n, *fn(dur * i / n)) for i in range(n + 1)]


# 立って待つ：呼吸、ゆっくり見回す、しっぽを小さく振る
action("idle", series(4.0, 24, lambda t: (merge(
    {"chest": (1.2 * math.sin(2 * math.pi * t / 2), 0, 0),
     "neck": (2 * math.sin(2 * math.pi * t / 4), 0, 6 * math.sin(2 * math.pi * t / 4)),
     "head": (0, 0, 4 * math.sin(2 * math.pi * t / 4 + 1))},
    wag(t, 10, 0.5)), None)))

# 歩く：4拍子（左後ろ→左前→右後ろ→右前）。頭と腰が小さく上下する
def walk_pose(t, period, amp, bendamp, bob):
    ph = 2 * math.pi * t / period
    off = {"H.L": 0.0, "F.L": 0.5 * math.pi, "H.R": math.pi, "F.R": 1.5 * math.pi}
    sw = {kk: amp * math.sin(ph + o) for kk, o in off.items()}
    lift = {kk: bendamp * max(0, math.sin(ph + o + math.pi / 2)) ** 1.5 for kk, o in off.items()}
    return merge(
        legs(sw["F.R"], sw["F.L"], sw["H.R"] * 0.9, sw["H.L"] * 0.9, lift),
        {"spine": (0, 0, 3 * math.sin(ph)), "spine2": (0, 0, 1.5 * math.sin(ph)), "chest": (0, 0, -2 * math.sin(ph)),
         "neck": (2.5 * math.sin(2 * ph), 0, -2 * math.sin(ph)), "head": (-1.5 * math.sin(2 * ph), 0, 0)},
        wag(t, 14, 1 / period),
    ), None

action("walk", series(0.7, 14, lambda t: walk_pose(t, 0.7, 22, 30, 0.004)))

# 走る：前足と後ろ足がそろって動く（ギャロップ）
def run_pose(t, period=0.36):
    ph = 2 * math.pi * t / period
    f = 38 * math.sin(ph)
    h = 38 * math.sin(ph + math.pi * 0.8)
    return merge(
        legs(f, f * 0.9, h, h * 0.9, {"F.R": 35 * max(0, -math.sin(ph)), "F.L": 35 * max(0, -math.sin(ph)),
                                     "H.R": 30 * max(0, math.sin(ph + math.pi * 0.8)), "H.L": 30 * max(0, math.sin(ph + math.pi * 0.8))}),
        {"hips": (6 * math.sin(ph), 0, 0), "chest": (-6 * math.sin(ph), 0, 0), "neck": (5 * math.sin(ph), 0, 0)},
        wag(t, 25, 1 / period),
    ), (0, 0, 0.018 * max(0, math.sin(ph)))

action("run", series(0.36, 12, run_pose))

def limbs(fr=(0, 0, 0), fl=(0, 0, 0), hr=(0, 0, 0), hl=(0, 0, 0)):
    """足ごとに（付け根, ひじ・ひざ, 手首・かかと）の前後の回転（度、＋で先が前へ）"""
    out = {}
    for side, v in ((".R", fr), (".L", fl)):
        for bone, deg in zip(("upperarm", "forearm", "hand"), v):
            out[bone + side] = (deg, 0, 0)
    for side, v in ((".R", hr), (".L", hl)):
        for bone, deg in zip(("thigh", "shin", "foot"), v):
            out[bone + side] = (deg, 0, 0)
    return out


# おすわり：体全体を起こし（おしりが下がる）、前足はまっすぐ、後ろ足をたたむ
SIT = merge(
    {"root": (CFG.get("sit_pitch", 32), 0, 0), "chest": (6, 0, 0), "neck": (-4, 0, 0), "head": (-18, 0, 0)},
    limbs((-32, 0, 0), (-32, 0, 0), (40, -120, 75), (40, -120, 75)),
)
SIT_LOC = (0, 0.0, -0.0)
action("sit", series(3.0, 12, lambda t: (merge(SIT, {"neck": (-4 + 2 * math.sin(2 * math.pi * t / 3), 0, 5 * math.sin(2 * math.pi * t / 3))}, wag(t, 8, 0.6)), SIT_LOC)))

# ふせ：おなかを床につけ、ひじから先を前に出す
LIE = merge(
    {"neck": (6, 0, 0), "head": (-4, 0, 0)},
    # 前足：ひじを床につけ、ひじから先を前へまっすぐ
    limbs((-50, 135, -82), (-50, 135, -82), (0, 0, 0), (0, 0, 0)),
    # 後ろ足：ひざを外へ開いて、足先を体の下にしまう
    {"thigh.R": (62, -28, 0), "shin.R": (-150, 0, 0), "foot.R": (95, 0, 0),
     "thigh.L": (62, 28, 0), "shin.L": (-150, 0, 0), "foot.L": (95, 0, 0)},
)
LIE_LOC = (0, 0, -0.105)
action("lie", series(4.0, 12, lambda t: (merge(LIE, {"chest": (1.5 * math.sin(2 * math.pi * t / 2), 0, 0)}, wag(t, 6, 0.4)), LIE_LOC)))

# ねる：ふせのまま頭を前足の上に置き、ゆっくり呼吸
# まるくなって眠る：体を少し横に倒し、背骨を弓なりに曲げて、頭をおしりの方へ。しっぽは体に沿わせる
SLEEP = merge(LIE, {
    "spine": (0, 0, 12), "spine2": (0, 0, 10), "chest": (0, 0, 14), "neck": (-30, 0, 22), "head": (8, 0, 14),
    "tail1": (0, 0, 55), "tail2": (0, 0, 40), "tail3": (0, 0, 30),
})
action("sleep", series(4.0, 12, lambda t: (merge(SLEEP, {"chest": (2.5 * math.sin(2 * math.pi * t / 4), 0, 0)}), LIE_LOC)))

# 食べる：首を下げて、もぐもぐ
action("eat", series(1.2, 12, lambda t: (merge(
    {"chest": (-6, 0, 0), "neck": (-55, 0, 0), "head": (-25 + 6 * math.sin(2 * math.pi * t / 0.4), 0, 0)},
    legs(8, 8, 0, 0, {"F.R": 10, "F.L": 10}), wag(t, 16, 1.6)), (0, 0, -0.006))))

# しっぽを振って喜ぶ：首をかしげる
action("wag", series(1.0, 16, lambda t: (merge(
    {"neck": (10, 0, 0), "head": (6, 14 * math.sin(2 * math.pi * t / 2), 0), "hips": (0, 0, 4 * math.sin(2 * math.pi * t * 3))},
    wag(t, 38, 3)), (0, 0, 0.004 * abs(math.sin(2 * math.pi * t * 3))))))

# ぶるぶる：体をねじって水を飛ばす
action("shake", series(0.7, 14, lambda t: (merge(
    {"chest": (0, 22 * math.sin(2 * math.pi * t * 6), 0), "spine": (0, -14 * math.sin(2 * math.pi * t * 6), 0),
     "spine2": (0, 4 * math.sin(2 * math.pi * t * 6), 0),
     "hips": (0, 10 * math.sin(2 * math.pi * t * 6), 0), "neck": (0, 18 * math.sin(2 * math.pi * t * 6 + 0.5), 0)},
    wag(t, 30, 6)), None)))

# お手：おすわりのまま、右の前足を差し出す
action("paw", series(1.6, 16, lambda t: (merge(
    SIT,
    {"upperarm.R": (-32 + 95 * min(1, math.sin(math.pi * min(t, 1.6) / 1.6) * 1.6), 0, -8),
     "forearm.R": (-25 * min(1, math.sin(math.pi * t / 1.6) * 1.6), 0, 0),
     "chest": (6, 0, -6), "head": (-14, 10, 0)},
    wag(t, 18, 2)), SIT_LOC), ), cyclic=False)

# あそぼ！のポーズ：前足を伸ばして胸を下げ、おしりを上げる
action("bow", series(1.2, 12, lambda t: (merge(
    {"chest": (-14, 0, 0), "spine": (-6, 0, 0), "neck": (22, 0, 0), "head": (-6, 0, 0)},
    limbs((50, 25, -20), (50, 25, -20), (0, 0, 0), (0, 0, 0)),
    wag(t, 35, 3)), None)))

# 休み姿勢に戻す
for b in pb:
    b.rotation_quaternion = Quaternion()
    b.location = Vector()

# ---------------------------------------------------------------- 書き出し
bpy.ops.object.select_all(action="DESELECT")
rig.select_set(True)
mesh.select_set(True)
bpy.context.view_layer.objects.active = rig
bpy.ops.export_scene.gltf(
    filepath=OUT,
    export_format="GLB",
    use_selection=True,
    export_animations=True,
    export_animation_mode="NLA_TRACKS",
    export_force_sampling=True,
    export_frame_step=1,
    export_image_format="JPEG",
    export_jpeg_quality=82,
    export_skins=True,
    export_def_bones=True,
    export_yup=True,
)
print("wrote", OUT)
