/**
 * おでかけ先の舞台：近所の公園、ドッグラン、海辺。
 * 犬が動ける範囲と、よけて通る物の位置は部屋と同じ（brain.ts の ROOM）。
 * 部屋でベッド・ごはん皿・植物・棚があった場所に、ベンチ・水飲み・木・岩などを置く。
 */
import { useSafeFrame as useFrame } from "./safeFrame";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import type { PlaceId } from "../lib/places";
import { ROOM } from "./brain";
import { dirt, grass, sand, sea } from "./textures";

/** 空の色（背景）と、地平のかすみ */
export const SKY: Record<PlaceId, { sky: string; fog: string }> = {
  park: { sky: "#BFE3FF", fog: "#DDEFFC" },
  dogrun: { sky: "#C6E6FF", fog: "#E2F2FF" },
  beach: { sky: "#9FD6FF", fog: "#D8F0FF" },
};

function rnd(seed: number) {
  let s = seed >>> 0 || 1;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

function repeated(tex: THREE.Texture, n: number) {
  const t = tex.clone();
  t.repeat.set(n, n);
  t.needsUpdate = true;
  return t;
}

export function Outdoor({ place }: { place: PlaceId }) {
  return (
    <group>
      <fog attach="fog" args={[SKY[place].fog, 7, 22]} />
      {place === "park" ? <Park /> : place === "dogrun" ? <DogRun /> : <Beach />}
    </group>
  );
}

/** 地面（大きな板。手前から地平まで） */
function Ground({ tex, n = 16, color = "#ffffff" }: { tex: THREE.Texture; n?: number; color?: string }) {
  const map = useMemo(() => repeated(tex, n), [tex, n]);
  return (
    <mesh rotation-x={-Math.PI / 2} position={[0, 0, -6]} receiveShadow>
      <planeGeometry args={[40, 30]} />
      <meshStandardMaterial map={map} color={color} roughness={1} />
    </mesh>
  );
}

/** 木（幹と、丸くまとまった葉） */
function Tree({ x, z, s = 1, tone = "#6FA65A" }: { x: number; z: number; s?: number; tone?: string }) {
  return (
    <group position={[x, 0, z]} scale={s}>
      <mesh position={[0, 0.45, 0]} castShadow>
        <cylinderGeometry args={[0.06, 0.09, 0.9, 8]} />
        <meshStandardMaterial color="#8A6142" roughness={0.9} />
      </mesh>
      <mesh position={[0, 1.05, 0]} castShadow>
        <icosahedronGeometry args={[0.42, 1]} />
        <meshStandardMaterial color={tone} roughness={0.85} flatShading />
      </mesh>
      <mesh position={[0.22, 0.88, 0.08]} castShadow>
        <icosahedronGeometry args={[0.28, 1]} />
        <meshStandardMaterial color={tone} roughness={0.85} flatShading />
      </mesh>
      <mesh position={[-0.2, 0.92, -0.06]} castShadow>
        <icosahedronGeometry args={[0.3, 1]} />
        <meshStandardMaterial color={tone} roughness={0.85} flatShading />
      </mesh>
    </group>
  );
}

/** 遠くの木立（地平に並ぶ） */
function TreeLine({ z, seed, tones }: { z: number; seed: number; tones: string[] }) {
  const trees = useMemo(() => {
    const r = rnd(seed);
    return Array.from({ length: 16 }, (_, i) => ({ x: -9 + i * 1.2 + r() * 0.6, z: z - r() * 1.5, s: 1.1 + r() * 0.9, tone: tones[Math.floor(r() * tones.length)] }));
  }, [seed, z, tones]);
  return (
    <group>
      {trees.map((t, i) => (
        <Tree key={i} {...t} />
      ))}
    </group>
  );
}

/** 小さな花（草の上に散らす） */
function Flowers({ seed, count = 60 }: { seed: number; count?: number }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const items = useMemo(() => {
    const r = rnd(seed);
    const colors = ["#FFFFFF", "#FFE27A", "#FFB3C7", "#C9B8FF"];
    return Array.from({ length: count }, () => {
      let x = 0;
      let z = 0;
      do {
        x = (r() * 2 - 1) * 2.6;
        z = -2.6 + r() * 3.4;
      } while (Math.abs(x) < 1.2 && z > -1.1); // 犬の通り道は空けておく
      return { x, z, c: new THREE.Color(colors[Math.floor(r() * colors.length)]) };
    });
  }, [seed, count]);
  const done = useRef(false);
  useFrame(() => {
    const m = ref.current;
    if (!m || done.current) return;
    const mat = new THREE.Matrix4();
    items.forEach((it, i) => {
      mat.makeTranslation(it.x, 0.03, it.z);
      m.setMatrixAt(i, mat);
      m.setColorAt(i, it.c);
    });
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    done.current = true;
  });
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, items.length]}>
      <sphereGeometry args={[0.025, 8, 6]} />
      <meshStandardMaterial roughness={0.7} />
    </instancedMesh>
  );
}

/** 公園のベンチ（犬の歩く場所の奥。カメラと犬の間に入らないように） */
function Bench({ x, z }: { x: number; z: number }) {
  const wood = "#B07A4E";
  const iron = "#4C4C52";
  return (
    <group position={[x, 0, z]} rotation-y={0.18}>
      {[-0.08, 0, 0.08].map((dz) => (
        <mesh key={dz} position={[0, 0.42, dz]} castShadow receiveShadow>
          <boxGeometry args={[0.95, 0.03, 0.065]} />
          <meshStandardMaterial color={wood} roughness={0.8} />
        </mesh>
      ))}
      {[0.55, 0.68].map((y) => (
        <mesh key={y} position={[0, y, -0.14]} rotation-x={-0.15} castShadow>
          <boxGeometry args={[0.95, 0.07, 0.025]} />
          <meshStandardMaterial color={wood} roughness={0.8} />
        </mesh>
      ))}
      {[-0.42, 0.42].map((dx) => (
        <group key={dx} position={[dx, 0, 0]}>
          <mesh position={[0, 0.21, 0.07]} castShadow>
            <boxGeometry args={[0.04, 0.42, 0.04]} />
            <meshStandardMaterial color={iron} roughness={0.5} metalness={0.4} />
          </mesh>
          <mesh position={[0, 0.4, -0.12]} castShadow>
            <boxGeometry args={[0.04, 0.8, 0.04]} />
            <meshStandardMaterial color={iron} roughness={0.5} metalness={0.4} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/** 水飲み（ごはん皿の場所）：石の台と水 */
function Fountain({ x, z }: { x: number; z: number }) {
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, 0.03, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.13, 0.14, 0.06, 20]} />
        <meshStandardMaterial color="#C9C4BA" roughness={0.9} />
      </mesh>
      <mesh position={[0, 0.061, 0]} rotation-x={-Math.PI / 2}>
        <circleGeometry args={[0.1, 20]} />
        <meshStandardMaterial color="#7FC4E8" roughness={0.1} metalness={0.1} />
      </mesh>
    </group>
  );
}

function Park() {
  const path = useMemo(() => repeated(dirt(), 3), []);
  const tones = useMemo(() => ["#6FA65A", "#5E9550", "#86B865"], []);
  return (
    <group>
      <Ground tex={grass("park")} />
      {/* 奥へ続く土の小道 */}
      <mesh rotation-x={-Math.PI / 2} rotation-z={0.25} position={[0.5, 0.003, -3.2]} receiveShadow>
        <planeGeometry args={[0.9, 7]} />
        <meshStandardMaterial map={path} roughness={1} />
      </mesh>
      <Bench x={-0.8} z={-1.55} />
      <Fountain x={ROOM.bowl.x} z={ROOM.bowl.z} />
      <Tree x={1.75} z={-1.1} s={0.9} />
      <Tree x={-1.75} z={-1.15} s={1.05} tone="#5E9550" />
      <Tree x={2.6} z={-2.4} s={1.3} tone="#86B865" />
      <Tree x={-2.8} z={-2.8} s={1.4} />
      <TreeLine z={-6} seed={7} tones={tones} />
      <Flowers seed={3} />
    </group>
  );
}

/** ドッグラン：低い木の柵、ハードル、水のバケツ、ウッドデッキ */
function DogRun() {
  const posts = useMemo(() => Array.from({ length: 19 }, (_, i) => -4.5 + i * 0.5), []);
  const tones = useMemo(() => ["#6FA65A", "#86B865"], []);
  return (
    <group>
      <Ground tex={grass("run")} />
      {/* 奥の柵 */}
      <group position={[0, 0, -2.4]}>
        {posts.map((x) => (
          <mesh key={x} position={[x, 0.3, 0]} castShadow>
            <boxGeometry args={[0.06, 0.6, 0.06]} />
            <meshStandardMaterial color="#C99B6B" roughness={0.85} />
          </mesh>
        ))}
        {[0.2, 0.45].map((y) => (
          <mesh key={y} position={[0, y, 0.035]} castShadow>
            <boxGeometry args={[9.2, 0.06, 0.02]} />
            <meshStandardMaterial color="#D8AE7E" roughness={0.85} />
          </mesh>
        ))}
      </group>
      {/* ハードル（奥の中ほど） */}
      {[-0.4, 0.6].map((x) => (
        <group key={x} position={[x, 0, -1.6]}>
          {[-0.28, 0.28].map((dx) => (
            <mesh key={dx} position={[dx, 0.2, 0]} castShadow>
              <cylinderGeometry args={[0.02, 0.02, 0.4, 8]} />
              <meshStandardMaterial color="#FFFFFF" roughness={0.6} />
            </mesh>
          ))}
          <mesh position={[0, 0.26, 0]} rotation-z={Math.PI / 2} castShadow>
            <cylinderGeometry args={[0.018, 0.018, 0.56, 8]} />
            <meshStandardMaterial color={x < 0 ? "#FF7A59" : "#4FB3E8"} roughness={0.5} />
          </mesh>
        </group>
      ))}
      {/* ウッドデッキ（ベッドの場所） */}
      <mesh position={[ROOM.bed.x, 0.04, ROOM.bed.z]} castShadow receiveShadow>
        <boxGeometry args={[0.9, 0.08, 0.7]} />
        <meshStandardMaterial color="#C3946A" roughness={0.8} />
      </mesh>
      {/* 水のバケツ（ごはん皿の場所） */}
      <group position={[ROOM.bowl.x, 0, ROOM.bowl.z]}>
        <mesh position={[0, 0.06, 0]} castShadow>
          <cylinderGeometry args={[0.11, 0.09, 0.12, 20, 1, true]} />
          <meshStandardMaterial color="#4FB3E8" roughness={0.4} side={THREE.DoubleSide} />
        </mesh>
        <mesh position={[0, 0.1, 0]} rotation-x={-Math.PI / 2}>
          <circleGeometry args={[0.105, 20]} />
          <meshStandardMaterial color="#A8DCF4" roughness={0.1} />
        </mesh>
      </group>
      <Tree x={1.75} z={-1.1} s={0.8} tone="#86B865" />
      <Tree x={-1.75} z={-1.15} s={0.9} />
      <TreeLine z={-5} seed={11} tones={tones} />
    </group>
  );
}

/** 海辺：砂浜、寄せる波、パラソル、岩、貝がら */
function Beach() {
  const water = useMemo(() => repeated(sea(), 6), []);
  const foam = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    water.offset.set(t * 0.01, t * 0.02);
    if (foam.current) foam.current.position.z = -2.25 + Math.sin(t * 0.6) * 0.12;
  });
  const shells = useMemo(() => {
    const r = rnd(5);
    return Array.from({ length: 10 }, () => ({ x: (r() * 2 - 1) * 2.4, z: -1.8 + r() * 0.9, rot: r() * 6, c: r() < 0.5 ? "#FFE4EC" : "#FFF6E8" }));
  }, []);
  return (
    <group>
      <Ground tex={sand()} n={14} />
      {/* 海 */}
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.01, -11]} receiveShadow>
        <planeGeometry args={[40, 17]} />
        <meshStandardMaterial map={water} roughness={0.25} metalness={0.1} />
      </mesh>
      {/* 波打ちぎわの白い泡 */}
      <mesh ref={foam} rotation-x={-Math.PI / 2} position={[0, 0.012, -2.25]}>
        <planeGeometry args={[40, 0.35]} />
        <meshStandardMaterial color="#FFFFFF" transparent opacity={0.75} roughness={0.6} />
      </mesh>
      {/* ぬれた砂 */}
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.006, -2.6]}>
        <planeGeometry args={[40, 0.9]} />
        <meshStandardMaterial color="#C9AE84" roughness={0.6} />
      </mesh>
      {/* パラソルとシート（ベッドの場所） */}
      <group position={[ROOM.bed.x, 0, ROOM.bed.z]}>
        <mesh rotation-x={-Math.PI / 2} position={[0, 0.005, 0]} receiveShadow>
          <planeGeometry args={[0.9, 0.7]} />
          <meshStandardMaterial color="#FF9C85" roughness={0.9} />
        </mesh>
        <mesh position={[0.1, 0.6, -0.1]} rotation-z={0.12} castShadow>
          <cylinderGeometry args={[0.015, 0.015, 1.2, 8]} />
          <meshStandardMaterial color="#FFFFFF" roughness={0.6} />
        </mesh>
        <mesh position={[0.17, 1.15, -0.1]} rotation-z={0.12} castShadow>
          <coneGeometry args={[0.7, 0.28, 16, 1, true]} />
          <meshStandardMaterial color="#FFD36B" roughness={0.7} side={THREE.DoubleSide} />
        </mesh>
      </group>
      {/* 岩（植物と棚の場所） */}
      <mesh position={[1.75, 0.12, -1.1]} scale={[1.2, 0.8, 1]} castShadow receiveShadow>
        <dodecahedronGeometry args={[0.2, 0]} />
        <meshStandardMaterial color="#8E8A84" roughness={0.95} flatShading />
      </mesh>
      <mesh position={[-1.75, 0.16, -1.15]} scale={[1.3, 0.9, 1.1]} castShadow receiveShadow>
        <dodecahedronGeometry args={[0.25, 0]} />
        <meshStandardMaterial color="#9A958E" roughness={0.95} flatShading />
      </mesh>
      {/* 水のお皿（ごはん皿の場所） */}
      <mesh position={[ROOM.bowl.x, 0.03, ROOM.bowl.z]} castShadow>
        <cylinderGeometry args={[0.1, 0.08, 0.06, 20]} />
        <meshStandardMaterial color="#4FB3E8" roughness={0.4} />
      </mesh>
      {shells.map((sh, i) => (
        <mesh key={i} position={[sh.x, 0.012, sh.z]} rotation={[-Math.PI / 2, 0, sh.rot]} scale={[1, 0.8, 0.4]}>
          <sphereGeometry args={[0.03, 10, 6, 0, Math.PI]} />
          <meshStandardMaterial color={sh.c} roughness={0.5} />
        </mesh>
      ))}
    </group>
  );
}
