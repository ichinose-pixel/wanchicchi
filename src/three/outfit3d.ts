/**
 * 首輪とバンダナを3Dの犬に着せる。首の骨にくっつけるので、首を下げても一緒に動く。
 * 位置はモデルの座標（前が +z、上が +y）で、首の骨（付け根と先）から決める。
 * 骨から決めるので、おとなのモデルなど全長や体つきが違うモデルでも首に合う。
 */
import * as THREE from "three";
import { outfitById } from "../lib/outfits";

/** 柴犬の子犬モデルの首の骨の長さ。輪の太さなどはこれを基準に大きさをそろえる */
const BASE_NECK = 0.0614;
/** 柴犬の子犬モデルの首の太さ（半径）。体から測れたときは、輪の太さをこれを基準にそろえる */
const BASE_GIRTH = 0.06;

type Neck = { center: THREE.Vector3; axis: THREE.Vector3; radius: number; u: number };

/**
 * 首輪を巻く位置：首の骨の付け根から 3割ほど先、少し下（のど側）と前。
 * 子犬モデルで測った位置（中心 0.001,0.241,0.107、太さ 0.079）と合うように比率を決めた。
 */
export function neckFrom(neckStart: THREE.Vector3, neckEnd: THREE.Vector3): Neck {
  const dir = new THREE.Vector3().subVectors(neckEnd, neckStart);
  const L = dir.length();
  const axis = dir.clone().normalize();
  const center = neckStart.clone().addScaledVector(dir, 0.3).add(new THREE.Vector3(0, -0.26 * L, 0.38 * L));
  return { center, axis, radius: 1.29 * L, u: L / BASE_NECK };
}

/**
 * 首の骨の長さは犬種で大きく違う（ダックスは長い）ので、骨だけから決めると首輪が首から外れる。
 * 首の骨の 3割の位置で体を輪切りにし、背中側と のど側の表面のまん中を中心、その半分を太さにする。
 * 測れないときは骨から決めた値のまま。
 */
export function fitToMesh(body: THREE.SkinnedMesh, start: THREE.Vector3, end: THREE.Vector3, guess: Neck): Neck {
  const pos = body.geometry.getAttribute("position");
  const dir = new THREE.Vector3().subVectors(end, start);
  const L = dir.length();
  const axis = dir.clone().normalize();
  const p = start.clone().addScaledVector(dir, 0.3);
  const e2 = new THREE.Vector3().crossVectors(axis, new THREE.Vector3(1, 0, 0)).normalize();
  const v = new THREE.Vector3();
  let lo = Infinity;
  let hi = -Infinity;
  let n = 0;
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).applyMatrix4(body.bindMatrix).sub(p);
    if (Math.abs(v.dot(axis)) > 0.005 || Math.abs(v.x) > 0.008 || v.length() > 3 * L) continue;
    const y = v.dot(e2);
    lo = Math.min(lo, y);
    hi = Math.max(hi, y);
    n++;
  }
  const half = (hi - lo) / 2;
  if (n < 4 || !(half > 0.01)) return guess;
  return { center: p.addScaledVector(e2, (lo + hi) / 2), axis: guess.axis, radius: half, u: half / BASE_GIRTH };
}

/** 骨の付け根の位置（バインド時。頂点に bindMatrix をかけたのと同じ座標） */
function bindPos(body: THREE.SkinnedMesh, i: number) {
  return new THREE.Vector3().setFromMatrixPosition(body.skeleton.boneInverses[i].clone().invert());
}

export function dressUp(model: THREE.Object3D, outfit: { collar: string | null; bandana: string | null }): () => void {
  let skinned: THREE.SkinnedMesh | null = null;
  model.traverse((o) => {
    if (!skinned && (o as THREE.SkinnedMesh).isSkinnedMesh) skinned = o as THREE.SkinnedMesh;
  });
  const body = skinned as THREE.SkinnedMesh | null;
  if (!body) return () => {};
  const idx = body.skeleton.bones.findIndex((b) => b.name === "neck");
  if (idx < 0) return () => {};
  const bone = body.skeleton.bones[idx];
  const headIdx = body.skeleton.bones.findIndex((b) => b.name === "head");
  if (headIdx < 0) return () => {};
  const NECK = fitToMesh(body, bindPos(body, idx), bindPos(body, headIdx), neckFrom(bindPos(body, idx), bindPos(body, headIdx)));
  const u = NECK.u;
  // バインド時の座標（頂点 × bindMatrix）→ 首の骨の座標
  const toBone = body.skeleton.boneInverses[idx].clone();

  const group = new THREE.Group();
  group.name = "outfit";
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), NECK.axis);
  // 首の前（あご側）の向き：前方 +z から、首の向きの成分を除いたもの
  const front = new THREE.Vector3(0, 0, 1).addScaledVector(NECK.axis, -NECK.axis.z).normalize();
  const down = new THREE.Vector3().crossVectors(NECK.axis, new THREE.Vector3(1, 0, 0)).normalize();

  // 首の断面の形を、体の頂点から測る（円ではなく、毛の表面に沿った輪にする）
  const prof = neckProfile(body, q, NECK);

  const collar = outfitById(outfit.collar);
  if (collar) {
    const ring = new THREE.Mesh(ringGeometry(prof, 0.004 * u, 0.006 * u, 0.0045 * u), new THREE.MeshStandardMaterial({ color: collar.color, roughness: 0.55 }));
    ring.quaternion.copy(q);
    ring.position.copy(NECK.center);
    ring.castShadow = true;
    group.add(ring);
    // 鈴またはタグ（あごの下）
    const front0 = prof.at(-Math.PI / 2);
    const tag = new THREE.Mesh(new THREE.SphereGeometry(0.0085 * u, 16, 12), new THREE.MeshStandardMaterial({ color: collar.accent ?? "#D9D4C7", metalness: 0.9, roughness: 0.25 }));
    tag.position.copy(NECK.center).addScaledVector(front, front0 + 0.012 * u).addScaledVector(NECK.axis, -0.004 * u);
    tag.castShadow = true;
    group.add(tag);
  }

  const bandana = outfitById(outfit.bandana);
  if (bandana) {
    // 首のまわりの帯 ＋ 胸の前に垂れる三角
    const band = new THREE.Mesh(ringGeometry(prof, 0.003 * u, 0.011 * u, 0.002 * u), new THREE.MeshStandardMaterial({ color: bandana.color, roughness: 0.9 }));
    band.quaternion.copy(q);
    band.position.copy(NECK.center).addScaledVector(NECK.axis, -0.012 * u);
    group.add(band);
    const root = new THREE.Vector3().copy(NECK.center).addScaledVector(NECK.axis, -0.012 * u).addScaledVector(front, prof.at(-Math.PI / 2) + 0.012 * u);
    const side = new THREE.Vector3(1, 0, 0);
    const tri = new THREE.BufferGeometry();
    const w = 0.07 * u;
    const pts = [
      root.clone().addScaledVector(side, -w).addScaledVector(front, -0.02 * u),
      root.clone().addScaledVector(side, w).addScaledVector(front, -0.02 * u),
      root.clone().addScaledVector(down, 0.075 * u).addScaledVector(front, 0.018 * u),
      root.clone().addScaledVector(down, 0.03 * u).addScaledVector(front, 0.014 * u),
    ];
    tri.setFromPoints([pts[0], pts[3], pts[2], pts[3], pts[1], pts[2], pts[0], pts[1], pts[3]]);
    tri.computeVertexNormals();
    const cloth = new THREE.Mesh(tri, new THREE.MeshStandardMaterial({ color: bandana.color, roughness: 0.9, side: THREE.DoubleSide }));
    cloth.castShadow = true;
    group.add(cloth);
    // 水玉の柄
    if (bandana.accent) {
      const dotMat = new THREE.MeshStandardMaterial({ color: bandana.accent, roughness: 0.9 });
      const n = new THREE.Vector3().subVectors(pts[1], pts[0]).cross(new THREE.Vector3().subVectors(pts[2], pts[0])).normalize();
      if (n.dot(front) < 0) n.negate();
      [
        [0.25, 0.3],
        [0.55, 0.2],
        [0.4, 0.55],
        [0.7, 0.45],
        [0.5, 0.8],
      ].forEach(([u, v]) => {
        const p = pts[0].clone().lerp(pts[1], u).lerp(pts[2], v * 0.85).addScaledVector(n, 0.0015 * u);
        const dot = new THREE.Mesh(new THREE.CircleGeometry(0.0055 * u, 12), dotMat);
        dot.position.copy(p);
        dot.lookAt(p.clone().add(n));
        group.add(dot);
      });
    }
  }

  group.applyMatrix4(toBone);
  bone.add(group);
  return () => {
    bone.remove(group);
    group.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose();
      (m.material as THREE.Material | undefined)?.dispose?.();
    });
  };
}

type Profile = { r: Float32Array; at: (angle: number) => number };
const BINS = 64;

/**
 * 首輪の面（首の向きに垂直な面）で体を輪切りにして、角度ごとの表面までの距離を測る。
 * 角度 0 は首輪の面の +x（犬の左右）。
 */
function neckProfile(body: THREE.SkinnedMesh, q: THREE.Quaternion, NECK: Neck): Profile {
  const pos = body.geometry.getAttribute("position");
  const inv = q.clone().invert();
  const v = new THREE.Vector3();
  const r = new Float32Array(BINS);
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).applyMatrix4(body.bindMatrix).sub(NECK.center).applyQuaternion(inv);
    if (Math.abs(v.z) > 0.007 * NECK.u) continue;
    const d = Math.hypot(v.x, v.y);
    if (d > NECK.radius * 1.8) continue; // 耳や前足など、首でないところ
    const b = Math.floor(((Math.atan2(v.y, v.x) / (Math.PI * 2) + 1) % 1) * BINS) % BINS;
    r[b] = Math.max(r[b], d);
  }
  // 測れなかった角度は円で補い、なめらかにする
  for (let i = 0; i < BINS; i++) if (!r[i]) r[i] = NECK.radius;
  // 肩や背中の毛を拾って大きくなりすぎないよう、首の太さの中央値で抑える
  const med = Array.from(r).sort((a, b) => a - b)[BINS >> 1];
  for (let i = 0; i < BINS; i++) r[i] = THREE.MathUtils.clamp(r[i], med * 0.85, med * 1.12);
  let cur = r;
  for (let k = 0; k < 3; k++) {
    const nx = new Float32Array(BINS);
    for (let i = 0; i < BINS; i++) nx[i] = (cur[(i + BINS - 1) % BINS] + 2 * cur[i] + cur[(i + 1) % BINS]) / 4;
    cur = nx;
  }
  const at = (a: number) => {
    const f = ((a / (Math.PI * 2) + 1) % 1) * BINS;
    const i = Math.floor(f) % BINS;
    const t = f - Math.floor(f);
    return cur[i] * (1 - t) + cur[(i + 1) % BINS] * t;
  };
  return { r: cur, at };
}

/** 首の形に沿った平たい輪（厚み thick、幅 width、表面からの浮き gap） */
function ringGeometry(prof: Profile, thick: number, width: number, gap: number) {
  const N = 96;
  const pos: number[] = [];
  const idx: number[] = [];
  // 断面は角を丸めた長方形（8点）
  const cs: [number, number][] = [
    [0, -width / 2],
    [thick * 0.7, -width / 2],
    [thick, -width / 2 + thick * 0.3],
    [thick, width / 2 - thick * 0.3],
    [thick * 0.7, width / 2],
    [0, width / 2],
    [-thick * 0.3, width / 4],
    [-thick * 0.3, -width / 4],
  ];
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2;
    const base = prof.at(a) + gap;
    for (const [out, z] of cs) pos.push(Math.cos(a) * (base + out), Math.sin(a) * (base + out), z);
  }
  const M = cs.length;
  for (let i = 0; i < N; i++)
    for (let j = 0; j < M; j++) {
      const a = i * M + j;
      const b = ((i + 1) % N) * M + j;
      const c = ((i + 1) % N) * M + ((j + 1) % M);
      const d = i * M + ((j + 1) % M);
      idx.push(a, b, d, b, c, d);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
