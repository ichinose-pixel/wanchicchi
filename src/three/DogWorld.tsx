/**
 * 3Dの部屋と犬。犬のふるまいは brain.ts が決め、ここでは描画と、タップの受け付けだけをする。
 * - 犬をタップ → なでる（onPet）
 * - 床をタップ → そこへ呼ぶ
 * - お世話（command）→ ごはん皿へ走る、ボールを取ってくる、泡だらけになってぶるぶる…
 */
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { Asset } from "expo-asset";
import { useEffect, useMemo, useRef, useState } from "react";
import { Platform } from "react-native";
import * as THREE from "three";
import { GLTFLoader, type GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import * as SkeletonUtils from "three/examples/jsm/utils/SkeletonUtils.js";
import type { Mood, Stage } from "../lib/types";
import { command, createBrain, ROOM, setMood, step, type BrainEvent, type BrainState, type Clip, type Command, type Vec } from "./brain";
import { STAGE_SCALE } from "./models";

export type WorldCommand = { n: number; c: Command };

type Props = {
  model: number;
  stage: Stage;
  mood: Mood;
  /** 外から頼むこと。n が変わるたびに 1回実行する */
  cmd: WorldCommand | null;
  onPet: () => void;
  onReady?: () => void;
  onError?: (e: unknown) => void;
};

export function DogWorld({ model, stage, mood, cmd, onPet, onReady, onError }: Props) {
  const gltf = useGltf(model, onError);
  const night = mood === "sleeping" || mood === "sleepy";
  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      camera={{ position: [0, 0.8, 1.7], fov: 45, near: 0.05, far: 30 }}
      gl={{ antialias: true }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.05;
      }}
      style={{ flex: 1 }}
    >
      <color attach="background" args={[night ? "#3B3A58" : "#F4E6D4"]} />
      <Lights night={night} />
      <Room night={night} />
      {gltf ? <World gltf={gltf} stage={stage} mood={mood} cmd={cmd} onPet={onPet} onReady={onReady} /> : null}
    </Canvas>
  );
}

/** GLB を読み込む（アプリ内のアセットを端末に用意してから読む） */
function useGltf(model: number, onError?: (e: unknown) => void) {
  const [gltf, setGltf] = useState<GLTF | null>(null);
  useEffect(() => {
    let alive = true;
    (async () => {
      const asset = Asset.fromModule(model);
      await asset.downloadAsync();
      const uri = asset.localUri ?? asset.uri;
      const g = await loadGltf(uri);
      if (alive) setGltf(g);
    })().catch((e) => alive && onError?.(e));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [model]);
  return gltf;
}

/**
 * GLB はそのまま読む。glTF の JSON（バッファを base64 で埋め込んだもの）は、
 * data: URI を通信で読めない環境（ブラウザ版の置き場所など）があるので、手元で GLB に組み直してから読む。
 */
async function loadGltf(uri: string): Promise<GLTF> {
  const loader = new GLTFLoader();
  if (Platform.OS === "web") {
    // テクスチャは <img> で読む（blob: への通信を禁じている環境でも読めるように）
    loader.register((parser) => {
      (parser as unknown as { textureLoader: THREE.Loader }).textureLoader = new THREE.TextureLoader(parser.options.manager);
      return { name: "wanchicchi_img_textures" };
    });
  }
  if (!/\.json(\?|#|$)/.test(uri)) return loader.loadAsync(uri);
  const res = await fetch(uri);
  if (!res.ok) throw new Error(`model ${res.status}`);
  return loader.parseAsync(jsonToGlb(await res.json()), "");
}

function jsonToGlb(json: { buffers: { uri?: string; byteLength: number }[] }): ArrayBuffer {
  const uri = json.buffers[0].uri ?? "";
  const b64 = uri.slice(uri.indexOf(",") + 1);
  const raw = atob(b64);
  const bin = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) bin[i] = raw.charCodeAt(i);
  json.buffers = [{ byteLength: bin.length }];
  const pad = (n: number) => (n + 3) & ~3;
  const text = new TextEncoder().encode(JSON.stringify(json));
  const jsonLen = pad(text.length);
  const binLen = pad(bin.length);
  const out = new ArrayBuffer(12 + 8 + jsonLen + 8 + binLen);
  const v = new DataView(out);
  const u8 = new Uint8Array(out);
  v.setUint32(0, 0x46546c67, true); // "glTF"
  v.setUint32(4, 2, true);
  v.setUint32(8, out.byteLength, true);
  v.setUint32(12, jsonLen, true);
  v.setUint32(16, 0x4e4f534a, true); // JSON
  u8.set(text, 20);
  u8.fill(0x20, 20 + text.length, 20 + jsonLen);
  const b = 20 + jsonLen;
  v.setUint32(b, binLen, true);
  v.setUint32(b + 4, 0x004e4942, true); // BIN
  u8.set(bin, b + 8);
  return out;
}

function Lights({ night }: { night: boolean }) {
  return (
    <>
      <hemisphereLight args={[night ? "#8EA2E0" : "#FFF4E6", night ? "#3A2E28" : "#A07A5A", night ? 1.0 : 1.1]} />
      <directionalLight
        castShadow
        position={[-1.6, 3.2, 1.6]}
        intensity={night ? 1.3 : 2.2}
        color={night ? "#B9C6FF" : "#FFE8CC"}
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-left={-2.2}
        shadow-camera-right={2.2}
        shadow-camera-top={2.2}
        shadow-camera-bottom={-2.2}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
      />
      {/* 窓からの光 */}
      <pointLight position={[0.9, 1.3, -1.2]} intensity={night ? 0.6 : 1.4} distance={4} color={night ? "#FFC27A" : "#FFFFFF"} />
    </>
  );
}

/** 部屋（床・壁・窓・ラグ・ベッド・ごはん皿） */
function Room({ night }: { night: boolean }) {
  const wall = night ? "#8C84A8" : "#F6E7D2";
  return (
    <group>
      {/* 床（フローリング） */}
      <mesh rotation-x={-Math.PI / 2} receiveShadow name="floor">
        <planeGeometry args={[4.4, 3.4]} />
        <meshStandardMaterial color={night ? "#6B5040" : "#C89466"} roughness={0.75} />
      </mesh>
      {Array.from({ length: 10 }, (_, i) => (
        <mesh key={i} rotation-x={-Math.PI / 2} position={[-2.2 + i * 0.44, 0.0005, 0]}>
          <planeGeometry args={[0.006, 3.4]} />
          <meshBasicMaterial color="#000" transparent opacity={0.08} />
        </mesh>
      ))}
      {/* 奥の壁と左の壁 */}
      <mesh position={[0, 1.2, -1.4]} receiveShadow>
        <planeGeometry args={[4.4, 2.4]} />
        <meshStandardMaterial color={wall} roughness={0.95} />
      </mesh>
      <mesh position={[-2.0, 1.2, 0]} rotation-y={Math.PI / 2} receiveShadow>
        <planeGeometry args={[3.4, 2.4]} />
        <meshStandardMaterial color={wall} roughness={0.95} />
      </mesh>
      {/* 幅木 */}
      <mesh position={[0, 0.04, -1.39]}>
        <boxGeometry args={[4.4, 0.08, 0.02]} />
        <meshStandardMaterial color="#FFFFFF" />
      </mesh>
      {/* 窓 */}
      <group position={[0.9, 1.25, -1.385]}>
        <mesh>
          <planeGeometry args={[1.0, 0.8]} />
          <meshBasicMaterial color={night ? "#2E3A70" : "#BFE3FF"} toneMapped={false} />
        </mesh>
        {[-0.5, 0, 0.5].map((x) => (
          <mesh key={`v${x}`} position={[x, 0, 0.01]}>
            <boxGeometry args={[0.05, 0.85, 0.03]} />
            <meshStandardMaterial color="#FFFFFF" />
          </mesh>
        ))}
        {[-0.4, 0, 0.4].map((y) => (
          <mesh key={`h${y}`} position={[0, y, 0.01]}>
            <boxGeometry args={[1.05, 0.05, 0.03]} />
            <meshStandardMaterial color="#FFFFFF" />
          </mesh>
        ))}
        {night ? (
          <mesh position={[0.25, 0.2, 0.005]}>
            <circleGeometry args={[0.07, 24]} />
            <meshBasicMaterial color="#FFF3C4" toneMapped={false} />
          </mesh>
        ) : null}
      </group>
      {/* ラグ */}
      <mesh rotation-x={-Math.PI / 2} position={[0.1, 0.004, 0.25]} receiveShadow>
        <circleGeometry args={[0.85, 48]} />
        <meshStandardMaterial color={night ? "#8A5A5A" : "#F2B8A2"} roughness={1} />
      </mesh>
      {/* ベッド */}
      <group position={[ROOM.bed.x, 0, ROOM.bed.z]}>
        <mesh position={[0, 0.06, 0]} rotation-x={-Math.PI / 2} castShadow receiveShadow>
          <torusGeometry args={[0.36, 0.08, 16, 40]} />
          <meshStandardMaterial color="#8DA9C4" roughness={0.9} />
        </mesh>
        <mesh position={[0, 0.03, 0]} receiveShadow>
          <cylinderGeometry args={[0.34, 0.34, 0.06, 40]} />
          <meshStandardMaterial color="#F4F1EA" roughness={1} />
        </mesh>
      </group>
      <Bowl />
      {/* 観葉植物 */}
      <group position={[1.75, 0, -1.1]}>
        <mesh position={[0, 0.14, 0]} castShadow>
          <cylinderGeometry args={[0.13, 0.1, 0.28, 24]} />
          <meshStandardMaterial color="#E8DCC8" roughness={0.8} />
        </mesh>
        {Array.from({ length: 7 }, (_, i) => (
          <mesh key={i} position={[Math.cos(i * 0.9) * 0.08, 0.42 + (i % 3) * 0.08, Math.sin(i * 0.9) * 0.08]} castShadow>
            <sphereGeometry args={[0.13 - (i % 3) * 0.02, 14, 10]} />
            <meshStandardMaterial color={i % 2 ? "#4F8A55" : "#3E7347"} roughness={0.8} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

const foodVisible = { current: false };

function Bowl() {
  const food = useRef<THREE.Mesh>(null);
  useFrame(() => {
    if (food.current) food.current.visible = foodVisible.current;
  });
  return (
    <group position={[ROOM.bowl.x, 0, ROOM.bowl.z]}>
      <mesh position={[0, 0.035, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.11, 0.085, 0.07, 32, 1, true]} />
        <meshStandardMaterial color="#E4574A" roughness={0.4} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, 0.004, 0]} rotation-x={-Math.PI / 2}>
        <circleGeometry args={[0.086, 32]} />
        <meshStandardMaterial color="#C9473B" />
      </mesh>
      <mesh ref={food} position={[0, 0.05, 0]}>
        <sphereGeometry args={[0.085, 20, 8, 0, Math.PI * 2, 0, Math.PI / 4]} />
        <meshStandardMaterial color="#9A5B2E" roughness={0.9} />
      </mesh>
    </group>
  );
}

const CLIP_FADE = 0.28;

function World({ gltf, stage, mood, cmd, onPet, onReady }: { gltf: GLTF; stage: Stage; mood: Mood; cmd: WorldCommand | null; onPet: () => void; onReady?: () => void }) {
  const dog = useRef<THREE.Group>(null);
  const ball = useRef<THREE.Mesh>(null);
  const brain = useRef<BrainState>(createBrain(mood));
  const scale = STAGE_SCALE[stage];
  const { camera } = useThree();

  const model = useMemo(() => {
    const m = SkeletonUtils.clone(gltf.scene) as THREE.Object3D;
    m.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (mesh.isMesh) {
        mesh.castShadow = true;
        mesh.frustumCulled = false;
        const mat = mesh.material as THREE.MeshStandardMaterial;
        if (mat && "roughness" in mat) {
          mat.roughness = Math.max(mat.roughness, 0.85);
          mat.metalness = 0;
        }
      }
    });
    return m;
  }, [gltf]);
  const mixer = useMemo(() => new THREE.AnimationMixer(model), [model]);
  const actions = useMemo(() => {
    const out: Partial<Record<Clip, THREE.AnimationAction>> = {};
    for (const clip of gltf.animations) out[clip.name as Clip] = mixer.clipAction(clip);
    return out;
  }, [gltf, mixer]);
  const playing = useRef<Clip | null>(null);

  // ボール（床にある / くわえている / 飛んでいる）
  const ballState = useRef<{ mode: "floor" | "mouth" | "fly"; at: Vec; from?: THREE.Vector3; t?: number }>({ mode: "floor", at: { x: 0.9, z: -0.8 } });
  // 泡
  const [bubbles, setBubbles] = useState<number>(0);

  useEffect(() => onReady?.(), [onReady]);

  useEffect(() => {
    brain.current = setMood(brain.current, mood);
  }, [mood]);

  useEffect(() => {
    if (!cmd) return;
    const c = cmd.c;
    if (c.type === "feed") foodVisible.current = true;
    if (c.type === "play") ballState.current = { mode: "fly", at: c.ball, from: new THREE.Vector3(0, 1.0, 2.0), t: 0 };
    brain.current = command(brain.current, c);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cmd?.n]);

  const handle = (e: BrainEvent) => {
    if (e === "ateFood") foodVisible.current = false;
    if (e === "pickBall") ballState.current = { mode: "mouth", at: brain.current.pos };
    if (e === "dropBall") {
      const b = brain.current;
      ballState.current = { mode: "floor", at: { x: b.pos.x + Math.sin(b.yaw) * 0.25 * scale, z: b.pos.z + Math.cos(b.yaw) * 0.25 * scale } };
    }
    if (e === "bubbles") setBubbles((n) => n + 1);
  };

  const look = useRef(new THREE.Vector3(0, 0.2, 0));
  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.1);
    const r = step(brain.current, dt);
    brain.current = r.b;
    r.events.forEach(handle);
    const b = r.b;

    // 動きの切り替え（なめらかに混ぜる）
    if (playing.current !== b.clip) {
      const next = actions[b.clip];
      const prev = playing.current ? actions[playing.current] : undefined;
      if (next) {
        next.reset().setEffectiveWeight(1).fadeIn(prev ? CLIP_FADE : 0).play();
        prev?.fadeOut(CLIP_FADE);
      }
      playing.current = b.clip;
    }
    // 大きくなると歩幅が広がるので、足の動きを少しゆっくりにする
    mixer.update(dt / Math.sqrt(scale));

    if (dog.current) {
      dog.current.position.set(b.pos.x, 0, b.pos.z);
      dog.current.rotation.y = b.yaw;
    }

    // ボール
    const bs = ballState.current;
    if (ball.current) {
      if (bs.mode === "mouth") {
        ball.current.position.set(b.pos.x + Math.sin(b.yaw) * 0.2 * scale, 0.17 * scale, b.pos.z + Math.cos(b.yaw) * 0.2 * scale);
      } else if (bs.mode === "fly" && bs.from) {
        bs.t = (bs.t ?? 0) + dt / 0.7;
        const k = Math.min(1, bs.t);
        const x = THREE.MathUtils.lerp(bs.from.x, bs.at.x, k);
        const z = THREE.MathUtils.lerp(bs.from.z, bs.at.z, k);
        const y = THREE.MathUtils.lerp(bs.from.y, 0.045, k) + Math.sin(k * Math.PI) * 0.5;
        ball.current.position.set(x, y, z);
        if (k >= 1) ballState.current = { mode: "floor", at: bs.at };
      } else {
        ball.current.position.set(bs.at.x, 0.045, bs.at.z);
      }
    }

    // カメラは犬を追いかける（大きく見えるように近め。成長に合わせて引く）
    const k = Math.min(1, dt * 1.8);
    const cx = THREE.MathUtils.clamp(b.pos.x * 0.75, -1.2, 1.2);
    const cz = Math.min(2.7, b.pos.z + 0.75 + 0.75 * scale);
    camera.position.lerp(new THREE.Vector3(cx, 0.42 + 0.32 * scale, cz), k);
    look.current.lerp(new THREE.Vector3(b.pos.x, 0.14 * scale, b.pos.z), k);
    camera.lookAt(look.current);
  });

  const tapDog = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    onPet();
  };
  const tapFloor = (e: ThreeEvent<PointerEvent>) => {
    brain.current = command(brain.current, { type: "call", at: { x: e.point.x, z: e.point.z } });
  };

  return (
    <>
      {/* 床のタップ（見えない板） */}
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.006, 0]} onPointerDown={tapFloor} visible={false}>
        <planeGeometry args={[4.4, 3.4]} />
        <meshBasicMaterial />
      </mesh>
      <group ref={dog}>
        <primitive object={model} scale={scale} />
        {/* なでる判定（体より少し大きめの透明な箱） */}
        <mesh position={[0, 0.2 * scale, 0]} onPointerDown={tapDog} visible={false}>
          <boxGeometry args={[0.32 * scale, 0.42 * scale, 0.56 * scale]} />
          <meshBasicMaterial />
        </mesh>
      </group>
      <mesh ref={ball} castShadow>
        <sphereGeometry args={[0.045, 24, 16]} />
        <meshStandardMaterial color="#FFD23F" roughness={0.6} />
      </mesh>
      {bubbles ? <Bubbles key={bubbles} brain={brain} scale={scale} /> : null}
    </>
  );
}

/** おふろの泡。犬のまわりにふわふわ浮かんで消える */
function Bubbles({ brain, scale }: { brain: React.RefObject<BrainState>; scale: number }) {
  const group = useRef<THREE.Group>(null);
  const seeds = useMemo(() => Array.from({ length: 22 }, () => ({ a: Math.random() * Math.PI * 2, r: 0.1 + Math.random() * 0.15, y: 0.1 + Math.random() * 0.25, s: 0.025 + Math.random() * 0.035, v: 0.05 + Math.random() * 0.1 })), []);
  const t = useRef(0);
  useFrame((_, dt) => {
    t.current += dt;
    const g = group.current;
    if (!g) return;
    const b = brain.current;
    g.position.set(b.pos.x, 0, b.pos.z);
    g.children.forEach((c, i) => {
      const sd = seeds[i];
      c.position.set(Math.cos(sd.a + t.current * 0.5) * sd.r * scale, (sd.y + t.current * sd.v) * scale, Math.sin(sd.a + t.current * 0.5) * sd.r * scale);
      const fade = Math.max(0, 1 - Math.max(0, t.current - 2.6) / 1.2);
      c.scale.setScalar(sd.s * scale * fade + 1e-4);
    });
    g.visible = t.current < 4;
  });
  return (
    <group ref={group}>
      {seeds.map((_, i) => (
        <mesh key={i}>
          <sphereGeometry args={[1, 14, 10]} />
          <meshStandardMaterial color="#FFFFFF" emissive="#D6ECFF" emissiveIntensity={0.55} transparent opacity={0.5} roughness={0.15} depthWrite={false} />
        </mesh>
      ))}
    </group>
  );
}
