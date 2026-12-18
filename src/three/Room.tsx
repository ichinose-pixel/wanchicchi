/**
 * 部屋：フローリング、しっくいの壁、窓とカーテン、ラグ、犬用ベッド、ごはん皿、観葉植物、棚、絵。
 * 寸法はメートル。物の置き場所は brain.ts の ROOM と合わせる。
 */
import { useSafeFrame as useFrame } from "./safeFrame";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { ROOM } from "./brain";
import { fabric, leaf, plaster, rug, windowView, woodFloor } from "./textures";

const W = 4.4; // 部屋の幅
const D = 3.4; // 奥行き
const BACK = -1.4; // 奥の壁
const LEFT = -2.0; // 左の壁

/** ごはん皿の中身が見えているか（食べ終わると消える） */
export const food = { amount: 0 };

/** 断面（半径, 高さ）を回してできる形 */
function lathe(points: [number, number][], segments = 48) {
  const g = new THREE.LatheGeometry(
    points.map(([r, y]) => new THREE.Vector2(r, y)),
    segments,
  );
  g.computeVertexNormals();
  return g;
}

/** ショップで手に入れて置いたもの（src/lib/shop.ts の色をそのまま使う） */
export type Deco = {
  bed?: { color: string; accent?: string } | null;
  rug?: { color: string; accent?: string } | null;
  toy?: { id: string; color: string; accent?: string } | null;
};

type RGB = [number, number, number];
const rgb = (hex: string): RGB => {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const mix = (a: RGB, b: RGB, t: number): RGB => [0, 1, 2].map((i) => Math.round(a[i] * (1 - t) + b[i] * t)) as RGB;

export function Room({ night, deco = {} }: { night: boolean; deco?: Deco }) {
  const floorTex = useMemo(() => {
    const t = woodFloor().clone();
    t.repeat.set(W / 1.1, D / 1.1);
    t.needsUpdate = true;
    return t;
  }, []);
  const wallTex = plaster(night ? [128, 124, 150] : [246, 236, 220]);
  return (
    <group>
      {/* 床 */}
      <mesh rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[W, D]} />
        <meshStandardMaterial map={floorTex} roughness={0.55} metalness={0} envMapIntensity={0.6} />
      </mesh>
      {/* 壁 */}
      <mesh position={[0, 1.2, BACK]} receiveShadow>
        <planeGeometry args={[W, 2.4]} />
        <meshStandardMaterial map={wallTex} roughness={0.95} />
      </mesh>
      <mesh position={[LEFT, 1.2, 0]} rotation-y={Math.PI / 2} receiveShadow>
        <planeGeometry args={[D, 2.4]} />
        <meshStandardMaterial map={wallTex} roughness={0.95} />
      </mesh>
      {/* 幅木 */}
      <mesh position={[0, 0.045, BACK + 0.008]} receiveShadow>
        <boxGeometry args={[W, 0.09, 0.016]} />
        <meshStandardMaterial color="#FBF8F2" roughness={0.6} />
      </mesh>
      <mesh position={[LEFT + 0.008, 0.045, 0]} receiveShadow>
        <boxGeometry args={[0.016, 0.09, D]} />
        <meshStandardMaterial color="#FBF8F2" roughness={0.6} />
      </mesh>
      <Window night={night} />
      <Picture />
      {/* ラグ */}
      <mesh rotation-x={-Math.PI / 2} position={[0.1, 0.004, 0.25]} receiveShadow>
        <circleGeometry args={[0.9, 64]} />
        <meshStandardMaterial map={deco.rug ? rug(rgb(deco.rug.color), mix(rgb(deco.rug.color), [255, 255, 255], 0.35), rgb(deco.rug.accent ?? deco.rug.color)) : rug()} roughness={1} />
      </mesh>
      <Bed color={deco.bed?.color} inner={deco.bed?.accent} />
      {deco.toy ? <Toy {...deco.toy} /> : null}
      <Bowl />
      <Plant />
      <Shelf />
    </group>
  );
}

function Window({ night }: { night: boolean }) {
  const frame = "#FFFFFF";
  const curtain = useMemo(() => curtainGeometry(), []);
  const cloth = fabric([236, 226, 206], 4);
  return (
    <group position={[0.9, 1.3, BACK]}>
      {/* 外の景色 */}
      <mesh position={[0, 0, 0.002]}>
        <planeGeometry args={[1.0, 0.85]} />
        <meshBasicMaterial map={windowView(night)} toneMapped={false} />
      </mesh>
      {/* 枠（奥行きあり） */}
      {[
        [0, 0.45, 1.12, 0.06],
        [0, -0.45, 1.12, 0.06],
        [-0.53, 0, 0.06, 0.96],
        [0.53, 0, 0.06, 0.96],
        [0, 0, 1.0, 0.03],
        [0, 0, 0.03, 0.85],
      ].map(([x, y, w, h], i) => (
        <mesh key={i} position={[x, y, 0.03]} castShadow receiveShadow>
          <boxGeometry args={[w, h, i < 4 ? 0.06 : 0.025]} />
          <meshStandardMaterial color={frame} roughness={0.5} />
        </mesh>
      ))}
      {/* 窓台 */}
      <mesh position={[0, -0.49, 0.07]} castShadow receiveShadow>
        <boxGeometry args={[1.2, 0.03, 0.14]} />
        <meshStandardMaterial color={frame} roughness={0.5} />
      </mesh>
      {/* カーテンレールとカーテン */}
      <mesh position={[0, 0.58, 0.1]}>
        <cylinderGeometry args={[0.012, 0.012, 1.7, 12]} />
        <meshStandardMaterial color="#B8A48C" metalness={0.6} roughness={0.35} />
      </mesh>
      {[-0.72, 0.72].map((x) => (
        <mesh key={x} geometry={curtain} position={[x, -0.25, 0.1]} castShadow receiveShadow>
          <meshStandardMaterial map={cloth} roughness={1} side={THREE.DoubleSide} />
        </mesh>
      ))}
    </group>
  );
}

/** ひだのあるカーテン（幅 0.36m、丈 1.65m） */
function curtainGeometry() {
  const g = new THREE.PlaneGeometry(0.36, 1.65, 36, 1);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    p.setZ(i, Math.sin(x * 70) * 0.025);
  }
  g.computeVertexNormals();
  return g;
}

/** 壁の絵（窓の外の景色を流用した風景画） */
function Picture() {
  return (
    <group position={[LEFT + 0.01, 1.35, -0.25]} rotation-y={Math.PI / 2}>
      <mesh castShadow>
        <boxGeometry args={[0.62, 0.46, 0.03]} />
        <meshStandardMaterial color="#9C7A55" roughness={0.6} />
      </mesh>
      <mesh position={[0, 0, 0.016]}>
        <planeGeometry args={[0.52, 0.36]} />
        <meshStandardMaterial map={windowView(false)} roughness={0.9} />
      </mesh>
    </group>
  );
}

/** 犬用のふかふかベッド */
function Bed({ color, inner }: { color?: string; inner?: string }) {
  const rim = useMemo(
    () =>
      lathe([
        [0.3, 0.035],
        [0.32, 0.07],
        [0.34, 0.12],
        [0.37, 0.155],
        [0.41, 0.165],
        [0.45, 0.15],
        [0.47, 0.11],
        [0.47, 0.05],
        [0.45, 0.01],
        [0.4, 0.0],
      ]),
    [],
  );
  const cushion = useMemo(
    () =>
      lathe([
        [0.001, 0.06],
        [0.15, 0.058],
        [0.26, 0.05],
        [0.31, 0.035],
        [0.32, 0.01],
        [0.3, 0.0],
      ]),
    [],
  );
  const rimTex = useMemo(() => {
    const t = fabric(color ? rgb(color) : [118, 148, 178], 7).clone();
    t.repeat.set(10, 2);
    t.needsUpdate = true;
    return t;
  }, [color]);
  const inTex = useMemo(() => {
    const t = fabric(inner ? rgb(inner) : [244, 238, 228], 8).clone();
    t.repeat.set(4, 4);
    t.needsUpdate = true;
    return t;
  }, [inner]);
  return (
    <group position={[ROOM.bed.x, 0, ROOM.bed.z]}>
      <mesh geometry={rim} castShadow receiveShadow>
        <meshStandardMaterial map={rimTex} roughness={1} side={THREE.DoubleSide} />
      </mesh>
      <mesh geometry={cushion} receiveShadow>
        <meshStandardMaterial map={inTex} roughness={1} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
}

/** 床に置いたおもちゃ（ラグの右手前） */
function Toy({ id, color, accent = "#FFFFFF" }: { id: string; color: string; accent?: string }) {
  const at: [number, number, number] = [0.62, 0, 0.62];
  if (id === "toy-rope") {
    // 結び目がふたつのロープ
    return (
      <group position={at} rotation-y={0.5}>
        <mesh position={[0, 0.022, 0]} rotation-z={Math.PI / 2} castShadow>
          <cylinderGeometry args={[0.012, 0.012, 0.2, 12]} />
          <meshStandardMaterial color={accent} roughness={1} />
        </mesh>
        {[-0.11, 0.11].map((x, i) => (
          <mesh key={x} position={[x, 0.026, 0]} castShadow>
            <sphereGeometry args={[0.026, 16, 12]} />
            <meshStandardMaterial color={i ? color : accent} roughness={1} />
          </mesh>
        ))}
        {[-0.05, 0.0, 0.05].map((x) => (
          <mesh key={x} position={[x, 0.022, 0]} rotation-z={Math.PI / 2} castShadow>
            <cylinderGeometry args={[0.0135, 0.0135, 0.022, 12]} />
            <meshStandardMaterial color={color} roughness={1} />
          </mesh>
        ))}
      </group>
    );
  }
  if (id === "toy-duck") {
    return (
      <group position={at} rotation-y={-0.6}>
        <mesh position={[0, 0.045, 0]} scale={[1.25, 0.85, 1]} castShadow>
          <sphereGeometry args={[0.05, 24, 16]} />
          <meshStandardMaterial color={color} roughness={0.35} />
        </mesh>
        <mesh position={[0.035, 0.1, 0]} castShadow>
          <sphereGeometry args={[0.032, 20, 14]} />
          <meshStandardMaterial color={color} roughness={0.35} />
        </mesh>
        <mesh position={[0.07, 0.097, 0]} rotation-z={-Math.PI / 2} castShadow>
          <coneGeometry args={[0.012, 0.03, 12]} />
          <meshStandardMaterial color={accent} roughness={0.4} />
        </mesh>
        {[0.017, -0.017].map((z) => (
          <mesh key={z} position={[0.055, 0.11, z]}>
            <sphereGeometry args={[0.005, 8, 6]} />
            <meshStandardMaterial color="#2A1E16" roughness={0.3} />
          </mesh>
        ))}
      </group>
    );
  }
  // ドーナツのぬいぐるみ
  return (
    <group position={at}>
      <mesh position={[0, 0.03, 0]} rotation-x={-Math.PI / 2} castShadow>
        <torusGeometry args={[0.06, 0.03, 16, 32]} />
        <meshStandardMaterial color={color} roughness={1} />
      </mesh>
      <mesh position={[0, 0.042, 0]} rotation-x={-Math.PI / 2} scale={[1, 1, 0.55]}>
        <torusGeometry args={[0.06, 0.026, 16, 32]} />
        <meshStandardMaterial color={accent} roughness={0.9} />
      </mesh>
    </group>
  );
}

/** ステンレスのごはん皿と、カリカリ */
function Bowl() {
  const bowl = useMemo(
    () =>
      lathe([
        [0.0, 0.012],
        [0.07, 0.012],
        [0.078, 0.02],
        [0.086, 0.05],
        [0.092, 0.058],
        [0.1, 0.058],
        [0.11, 0.05],
        [0.118, 0.006],
        [0.112, 0.0],
        [0.0, 0.0],
      ]),
    [],
  );
  const kibble = useRef<THREE.InstancedMesh>(null);
  const pieces = useMemo(() => {
    const r = mulberry(5);
    return Array.from({ length: 70 }, () => {
      const a = r() * Math.PI * 2;
      const d = Math.sqrt(r()) * 0.07;
      const h = 0.02 + (0.07 - d) * 0.35 + r() * 0.01;
      return { x: Math.cos(a) * d, y: h, z: Math.sin(a) * d, rx: r() * 6, ry: r() * 6, order: r() };
    });
  }, []);
  const shown = useRef(-1);
  const m = useMemo(() => new THREE.Matrix4(), []);
  useFrame(() => {
    const k = kibble.current;
    if (!k) return;
    const n = Math.round(food.amount * pieces.length);
    if (n === shown.current) return;
    shown.current = n;
    pieces.forEach((p, i) => {
      // 上に盛られたものから減っていく
      const visible = i < n;
      m.compose(new THREE.Vector3(p.x, p.y, p.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(p.rx, p.ry, 0)), new THREE.Vector3().setScalar(visible ? 1 : 0));
      k.setMatrixAt(i, m);
    });
    k.instanceMatrix.needsUpdate = true;
  });
  return (
    <group position={[ROOM.bowl.x, 0, ROOM.bowl.z]}>
      <mesh geometry={bowl} castShadow receiveShadow>
        <meshStandardMaterial color="#D9DDE2" metalness={0.85} roughness={0.28} side={THREE.DoubleSide} />
      </mesh>
      <instancedMesh ref={kibble} args={[undefined, undefined, pieces.length]} castShadow>
        <dodecahedronGeometry args={[0.011, 0]} />
        <meshStandardMaterial color="#8A5530" roughness={0.85} />
      </instancedMesh>
    </group>
  );
}

/** 観葉植物（陶器の鉢と、大きな葉） */
function Plant() {
  const pot = useMemo(
    () =>
      lathe([
        [0.0, 0.0],
        [0.1, 0.0],
        [0.115, 0.02],
        [0.135, 0.26],
        [0.15, 0.28],
        [0.15, 0.3],
        [0.13, 0.3],
        [0.12, 0.27],
      ]),
    [],
  );
  const leafGeo = useMemo(() => {
    // 先がとがった、ゆるく反った葉
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.bezierCurveTo(0.09, 0.06, 0.1, 0.22, 0, 0.32);
    shape.bezierCurveTo(-0.1, 0.22, -0.09, 0.06, 0, 0);
    const g = new THREE.ShapeGeometry(shape, 12);
    const p = g.attributes.position;
    const uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const y = p.getY(i);
      p.setZ(i, -y * y * 0.9 - x * x * 1.5);
      uv.setXY(i, x / 0.2 + 0.5, y / 0.32);
    }
    g.computeVertexNormals();
    return g;
  }, []);
  const leaves = useMemo(() => {
    const r = mulberry(13);
    return Array.from({ length: 12 }, (_, i) => ({ yaw: (i / 12) * Math.PI * 2 + r() * 0.4, tilt: r(), h: 0.18 + r() * 0.26, s: 0.75 + r() * 0.45 }));
  }, []);
  return (
    <group position={[1.75, 0, -1.1]}>
      <mesh geometry={pot} castShadow receiveShadow>
        <meshStandardMaterial color="#EFE8DC" roughness={0.45} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, 0.275, 0]} rotation-x={-Math.PI / 2}>
        <circleGeometry args={[0.13, 24]} />
        <meshStandardMaterial color="#4A3626" roughness={1} />
      </mesh>
      {leaves.map((l, i) => {
        // 茎は鉢の中心から外へ斜めに伸び、その先に葉がつく
        const a = 0.25 + l.tilt * 0.35;
        const tip: [number, number, number] = [0, l.h * Math.cos(a), -l.h * Math.sin(a)];
        return (
          <group key={i} position={[0, 0.27, 0]} rotation-y={l.yaw}>
            <mesh position={[0, tip[1] / 2, tip[2] / 2]} rotation-x={-a}>
              <cylinderGeometry args={[0.004, 0.006, l.h, 6]} />
              <meshStandardMaterial color="#5E7F45" roughness={0.8} />
            </mesh>
            <mesh geometry={leafGeo} position={tip} rotation-x={-(0.7 + l.tilt * 0.6)} scale={l.s} castShadow>
              <meshStandardMaterial map={leaf()} roughness={0.6} side={THREE.DoubleSide} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}

/** 小さな木の棚（本と写真立て） */
function Shelf() {
  const wood = "#B88A5E";
  const books = ["#C75B4A", "#4D7EA8", "#E0B44C", "#6E9E6B", "#8D6AA8"];
  return (
    <group position={[-1.72, 0, -1.17]}>
      <mesh position={[0, 0.27, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.5, 0.54, 0.38]} />
        <meshStandardMaterial color={wood} roughness={0.6} />
      </mesh>
      <mesh position={[0, 0.27, 0.191]}>
        <planeGeometry args={[0.44, 0.48]} />
        <meshStandardMaterial color="#9E7449" roughness={0.7} />
      </mesh>
      {books.map((c, i) => (
        <mesh key={c} position={[-0.17 + i * 0.045, 0.54 + 0.09 + (i % 2) * 0.01, -0.02]} castShadow>
          <boxGeometry args={[0.038, 0.18 + (i % 2) * 0.02, 0.15]} />
          <meshStandardMaterial color={c} roughness={0.8} />
        </mesh>
      ))}
      <group position={[0.13, 0.62, 0]} rotation-y={-0.4}>
        <mesh castShadow>
          <boxGeometry args={[0.13, 0.16, 0.015]} />
          <meshStandardMaterial color="#FFFFFF" roughness={0.5} />
        </mesh>
        <mesh position={[0, 0, 0.009]}>
          <planeGeometry args={[0.1, 0.13]} />
          <meshStandardMaterial map={windowView(false)} roughness={0.9} />
        </mesh>
      </group>
    </group>
  );
}

function mulberry(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
