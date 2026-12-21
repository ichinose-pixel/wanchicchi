/**
 * 読み込んだ犬のモデル（GLB）の骨入れを、アプリの中で整える。
 * 元の生成データ（Meshy の出力）は手元にないので、scripts/dog3d/rig.py をやり直す代わりに、読み込んだあとで直す。
 *
 * - smoothNeckWeights: 胸・首・頭の重みを、となりの頂点となじませる（首をひねったときに一か所で折れたり、細く伸びたりしないように）
 * - makeTurnClip: 歩く動きから「その場で向きを変える足ぶみ」の動きを作る（前へ進まない、小さな歩幅）
 * - strideSpeed: 歩く・走る動きで、床に着いている足が後ろへ動く速さを測る（体の進む速さと合わせ、足がすべって見えないように）
 */
import * as THREE from "three";

/** 首まわりの重みをなじませる。同じ形を何度読み込んでも 1 回だけ直す */
export function smoothNeckWeights(geo: THREE.BufferGeometry, bones: number[], opts: { repeat?: number; amount?: number } = {}) {
  if (geo.userData.neckSmoothed || bones.length < 2) return false;
  const pos = geo.getAttribute("position") as THREE.BufferAttribute | undefined;
  const si = geo.getAttribute("skinIndex") as THREE.BufferAttribute | undefined;
  const sw = geo.getAttribute("skinWeight") as THREE.BufferAttribute | undefined;
  if (!pos || !si || !sw) return false;
  const n = pos.count;
  const nb = bones.length;
  const slot = new Map(bones.map((b, i) => [b, i]));

  // 模様の継ぎ目で同じ位置の頂点が分かれているので、位置でまとめる（つながりを途切れさせない）
  const key = new Map<string, number>();
  const group = new Int32Array(n);
  let groups = 0;
  for (let i = 0; i < n; i++) {
    const k = `${pos.getX(i).toFixed(5)},${pos.getY(i).toFixed(5)},${pos.getZ(i).toFixed(5)}`;
    let g = key.get(k);
    if (g == null) key.set(k, (g = groups++));
    group[i] = g;
  }

  // まとめた点ごとの、首まわりの骨の重み（と、それ以外の骨の重みの合計）
  const W = new Float64Array(groups * nb);
  const other = new Float64Array(groups);
  const cnt = new Float64Array(groups);
  for (let i = 0; i < n; i++) {
    const g = group[i];
    cnt[g]++;
    for (let j = 0; j < 4; j++) {
      const w = sw.getComponent(i, j);
      const s = slot.get(si.getComponent(i, j));
      if (s == null) other[g] += w;
      else W[g * nb + s] += w;
    }
  }
  for (let g = 0; g < groups; g++) {
    other[g] /= cnt[g];
    for (let s = 0; s < nb; s++) W[g * nb + s] /= cnt[g];
  }

  // となりどうし（面の辺）
  const idx = geo.getIndex();
  const tri = idx ? idx.array : Array.from({ length: n }, (_, i) => i);
  const nbrs: Set<number>[] = Array.from({ length: groups }, () => new Set<number>());
  for (let t = 0; t + 2 < tri.length; t += 3) {
    const a = group[tri[t]], b = group[tri[t + 1]], c = group[tri[t + 2]];
    nbrs[a].add(b).add(c);
    nbrs[b].add(a).add(c);
    nbrs[c].add(a).add(b);
  }

  // 首まわりの骨だけで動いている所（ほかの骨が少ない所）だけをなじませる。足やしっぽの付け根は触らない
  const free = (g: number) => other[g] < 0.15;
  const amount = opts.amount ?? 0.5;
  let cur = W;
  for (let r = 0; r < (opts.repeat ?? 6); r++) {
    const next = new Float64Array(cur);
    for (let g = 0; g < groups; g++) {
      if (!free(g) || nbrs[g].size === 0) continue;
      let tot = 0;
      for (let s = 0; s < nb; s++) tot += cur[g * nb + s];
      if (tot < 1e-6) continue;
      const avg = new Float64Array(nb);
      let m = 0;
      for (const h of nbrs[g]) {
        let th = 0;
        for (let s = 0; s < nb; s++) th += cur[h * nb + s];
        if (th < 1e-6) continue;
        for (let s = 0; s < nb; s++) avg[s] += cur[h * nb + s] / th;
        m++;
      }
      if (!m) continue;
      // 割合をなじませて、首まわりの重みの合計は変えない
      for (let s = 0; s < nb; s++) next[g * nb + s] = ((1 - amount) * (cur[g * nb + s] / tot) + (amount * avg[s]) / m) * tot;
    }
    cur = next;
  }

  // 書き戻す：首まわりの骨は新しい重みに、ほかの骨はそのまま。4 つの枠に入りきらなければ小さい方を落とす
  let changed = 0;
  for (let i = 0; i < n; i++) {
    const g = group[i];
    if (!free(g)) continue;
    const list: { b: number; w: number }[] = [];
    for (let j = 0; j < 4; j++) {
      const b = si.getComponent(i, j);
      const w = sw.getComponent(i, j);
      if (!slot.has(b) && w > 0) list.push({ b, w });
    }
    for (let s = 0; s < nb; s++) if (cur[g * nb + s] > 1e-4) list.push({ b: bones[s], w: cur[g * nb + s] });
    list.sort((a, b) => b.w - a.w);
    const top = list.slice(0, 4);
    const tot = top.reduce((a, x) => a + x.w, 0) || 1;
    for (let j = 0; j < 4; j++) {
      si.setComponent(i, j, top[j]?.b ?? 0);
      sw.setComponent(i, j, top[j] ? top[j].w / tot : 0);
    }
    changed++;
  }
  si.needsUpdate = true;
  sw.needsUpdate = true;
  geo.userData.neckSmoothed = true;
  return changed > 0;
}

const LEG = /^(upperarm|forearm|hand|thigh|shin|foot)/;

/**
 * その場で向きを変える足ぶみ。歩く動きの足の振りを小さくし（rest の姿勢へ寄せる）、背骨のゆれも弱める。
 * rest: 骨の名前 → 休み姿勢の回転・位置（モデルを読み込んだときの値）
 */
export function makeTurnClip(walk: THREE.AnimationClip, rest: Map<string, { q: THREE.Quaternion; p: THREE.Vector3 }>, legAmount = 0.5, bodyAmount = 0.35) {
  const tmp = new THREE.Quaternion();
  const tracks = walk.tracks.map((tr) => {
    const [bone, prop] = splitTrack(tr.name);
    const r = rest.get(bone);
    const keep = LEG.test(bone) ? legAmount : bodyAmount;
    const values = Float32Array.from(tr.values);
    if (r && prop === "quaternion") {
      for (let i = 0; i + 3 < values.length; i += 4) {
        tmp.fromArray(values, i);
        tmp.copy(r.q.clone().slerp(tmp, keep));
        tmp.toArray(values, i);
      }
    } else if (r && prop === "position") {
      for (let i = 0; i + 2 < values.length; i += 3) {
        values[i] = r.p.x + (values[i] - r.p.x) * keep;
        values[i + 1] = r.p.y + (values[i + 1] - r.p.y) * keep;
        values[i + 2] = r.p.z + (values[i + 2] - r.p.z) * keep;
      }
    }
    const T = tr.constructor as new (name: string, times: ArrayLike<number>, values: ArrayLike<number>) => THREE.KeyframeTrack;
    return new T(tr.name, Float32Array.from(tr.times), values);
  });
  return new THREE.AnimationClip("turn", walk.duration, tracks);
}

function splitTrack(name: string): [string, string] {
  const i = name.lastIndexOf(".");
  return [name.slice(0, i), name.slice(i + 1)];
}

/**
 * 床に着いている足が、体に対して後ろへ動く速さ（モデルの単位/秒、動きの速さ 1 のとき）。
 * 足先の骨の高さが低い（床に着いている）間の、前後の動きの速さの中央値。測れなければ 0。
 * root: モデルのいちばん上（犬は +Z が前）。feet: 足先の骨
 */
export function strideSpeed(root: THREE.Object3D, clip: THREE.AnimationClip, feet: THREE.Object3D[], samples = 48) {
  return measureStride(root, clip, feet, samples).speed;
}

/**
 * speed: strideSpeed と同じ。sweep: 足先が前後に動く幅を 1 周の時間で割ったもの（速さが測れない動きを、ほかの動きとくらべて見積もる用）
 */
export function measureStride(root: THREE.Object3D, clip: THREE.AnimationClip, feet: THREE.Object3D[], samples = 48) {
  if (!feet.length || clip.duration <= 0) return { speed: 0, sweep: 0 };
  const mixer = new THREE.AnimationMixer(root);
  const action = mixer.clipAction(clip);
  action.play();
  const v = new THREE.Vector3();
  const ys: number[][] = feet.map(() => []);
  const zs: number[][] = feet.map(() => []);
  const dt = clip.duration / samples;
  for (let i = 0; i <= samples; i++) {
    mixer.setTime(i * dt);
    root.updateMatrixWorld(true);
    feet.forEach((f, k) => {
      // モデルの中の座標で測る（部屋のどこに置かれていても同じ値に）
      root.worldToLocal(f.getWorldPosition(v));
      ys[k].push(v.y);
      zs[k].push(v.z);
    });
  }
  action.stop();
  mixer.uncacheClip(clip);
  mixer.uncacheRoot(root);
  const sweep = zs.reduce((a, z) => a + Math.max(...z) - Math.min(...z), 0) / feet.length / clip.duration;
  // 「床に着いている」とみなす高さを、ゆるい方から順にきびしくして試す（走る動きは足が高く上がり、着いている間が短い）
  for (const frac of [0.35, 0.2, 0.1]) {
    const speeds: number[] = [];
    feet.forEach((_, k) => {
      const y = ys[k];
      const lo = Math.min(...y), hi = Math.max(...y);
      const cut = lo + (hi - lo) * frac;
      for (let i = 0; i < samples; i++) {
        if (y[i] > cut || y[i + 1] > cut) continue;
        speeds.push(-(zs[k][i + 1] - zs[k][i]) / dt);
      }
    });
    const pos = speeds.filter((s) => s > 0).sort((a, b) => a - b);
    // 足を着いている間の大半で後ろへ動いていれば、その速さ（中央値）
    if (pos.length >= 3 && pos.length >= speeds.length * 0.6) return { speed: pos[Math.floor(pos.length / 2)], sweep };
  }
  return { speed: 0, sweep };
}

/**
 * 体が進む速さに合わせた、歩く・走る動きの速さ（足が床をすべって見えないように）。
 * speed: 体の速さ（m/秒）、stride: strideSpeed の値、scale: モデルの大きさ（モデルの単位 → m）
 * 測れなかったとき（stride が 0）は fallback を使う
 */
export function gaitTimeScale(speed: number, stride: number, scale: number, fallback: number, min = 0.4, max = 2.2) {
  if (!(stride > 0) || !(scale > 0)) return fallback;
  return THREE.MathUtils.clamp(speed / (stride * scale), min, max);
}

/**
 * 毎コマ回転を足す骨の、足す前の姿勢を覚える。three.js の mixer は値が前のコマと同じ骨を書き直さないので、
 * 次のコマで動きを進める前に restorePose で戻さないと、足した回転がたまっていく（首がどんどん反り返る）
 */
export function savePose(pose: Map<THREE.Object3D, THREE.Quaternion>, bones: (THREE.Object3D | undefined)[]) {
  for (const b of bones) {
    if (!b) continue;
    const q = pose.get(b);
    if (q) q.copy(b.quaternion);
    else pose.set(b, b.quaternion.clone());
  }
}

/** 覚えておいた姿勢に戻す（前のコマで足した回転を消す） */
export function restorePose(pose: Map<THREE.Object3D, THREE.Quaternion>) {
  pose.forEach((q, b) => b.quaternion.copy(q));
}

/**
 * 休み姿勢で、鼻先が体のまっすぐ前からどれだけ横を向いているか（ラジアン、＋で犬の左＝+X）。
 * 生成したモデルは、写真のポーズのまま頭が少し横を向いていることがある（柴犬の子犬は右へ 27° ほど）。
 * 頭の骨で動く頂点のうち、いちばん前（鼻先）の平均の位置と、頭の付け根の位置から測る。測れなければ 0
 */
export function snoutYaw(mesh: THREE.SkinnedMesh, head = "head") {
  const k = mesh.skeleton.bones.findIndex((b) => b.name === head);
  const geo = mesh.geometry;
  const pos = geo.getAttribute("position");
  const si = geo.getAttribute("skinIndex");
  const sw = geo.getAttribute("skinWeight");
  if (k < 0 || !pos || !si || !sw) return 0;
  const joint = new THREE.Vector3().setFromMatrixPosition(mesh.skeleton.boneInverses[k].clone().invert());
  const v = new THREE.Vector3();
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i < pos.count; i++) {
    let w = 0;
    for (let j = 0; j < 4; j++) if (si.getComponent(i, j) === k) w += sw.getComponent(i, j);
    if (w > 0.5) pts.push(v.fromBufferAttribute(pos, i).applyMatrix4(mesh.bindMatrix).clone());
  }
  if (pts.length < 20) return 0;
  // 鼻先：頭の付け根からいちばん前の点までの長さの、前から 2 割の範囲
  const zmax = Math.max(...pts.map((p) => p.z));
  const len = zmax - joint.z;
  if (!(len > 1e-4)) return 0;
  const tip = pts.filter((p) => p.z > zmax - len * 0.2);
  const tx = tip.reduce((a, p) => a + p.x, 0) / tip.length;
  const tz = tip.reduce((a, p) => a + p.z, 0) / tip.length;
  return Math.atan2(tx - joint.x, tz - joint.z);
}

/**
 * 骨を「休み姿勢での上（+Y）」の軸まわりに回すための、骨の中での軸。
 * 首・頭にかけると、動きの姿勢をこわさずに、頭の向きだけを左右に直せる
 */
export function bindUpAxis(mesh: THREE.SkinnedMesh, bone: string) {
  const k = mesh.skeleton.bones.findIndex((b) => b.name === bone);
  if (k < 0) return null;
  const q = new THREE.Quaternion();
  mesh.skeleton.boneInverses[k].clone().invert().decompose(new THREE.Vector3(), q, new THREE.Vector3());
  return new THREE.Vector3(0, 1, 0).applyQuaternion(q.invert()).normalize();
}

const FRONT = /^(upperarm|forearm|hand)/;

/**
 * 小走り（トロット）：対角の足（左前と右後ろ、右前と左後ろ）がそろって動く 2 拍子の歩き方。
 * 歩く動き（左後→左前→右後→右前の 4 拍子）の前足だけを 1/4 周ずらすと、前足が対角の後ろ足とそろう。
 * 背骨の左右のゆれは小さく（トロットでは胴はほぼまっすぐ）
 */
export function makeTrotClip(walk: THREE.AnimationClip, rest: Map<string, { q: THREE.Quaternion; p: THREE.Vector3 }>, sway = 0.5) {
  const T = walk.duration;
  const tmp = new THREE.Quaternion();
  const tracks = walk.tracks.map((tr) => {
    const [bone, prop] = splitTrack(tr.name);
    const n = tr.getValueSize();
    let values = Float32Array.from(tr.values);
    if (FRONT.test(bone) && T > 0) {
      // t の値 ← 元の動きの t + T/4 の値（1 周で回り込む）
      values = new Float32Array(tr.times.length * n);
      const a = new THREE.Quaternion(), b = new THREE.Quaternion();
      tr.times.forEach((t, i) => {
        let u = t + T / 4;
        u -= Math.floor(u / T) * T;
        // u をはさむ 2 つのキーの間で補間する（回転は球面補間）
        const times = tr.times;
        let j = 0;
        while (j < times.length - 2 && times[j + 1] <= u) j++;
        const span = times[j + 1] - times[j];
        const k = span > 0 ? Math.min(1, Math.max(0, (u - times[j]) / span)) : 0;
        if (prop === "quaternion") {
          a.fromArray(tr.values, j * 4);
          b.fromArray(tr.values, (j + 1) * 4);
          a.slerp(b, k).normalize().toArray(values, i * 4);
        } else for (let c = 0; c < n; c++) values[i * n + c] = tr.values[j * n + c] * (1 - k) + tr.values[(j + 1) * n + c] * k;
      });
    } else if (/^(spine|chest)/.test(bone) && prop === "quaternion") {
      const r = rest.get(bone);
      if (r)
        for (let i = 0; i + 3 < values.length; i += 4) {
          tmp.fromArray(values, i);
          tmp.copy(r.q.clone().slerp(tmp, sway));
          tmp.toArray(values, i);
        }
    }
    const C = tr.constructor as new (name: string, times: ArrayLike<number>, values: ArrayLike<number>) => THREE.KeyframeTrack;
    return new C(tr.name, Float32Array.from(tr.times), values);
  });
  return new THREE.AnimationClip("trot", T, tracks);
}
