/**
 * 3Dの部屋と犬。犬のふるまいは brain.ts が決め、ここでは描画と、タップの受け付けだけをする。
 * - 犬をタップ → なでる（onPet）・長押し → onHold（しつけのメニュー）
 * - 床をタップ → そこへ呼ぶ
 * - お世話（command）→ ごはん皿へ走る、ボールを取ってくる、泡だらけになってぶるぶる…
 * - 日齢に合わせて、大きさと体つき（頭・足・胴の比率）が少しずつ変わる
 */
import { Canvas, useThree, type ThreeEvent } from "@react-three/fiber";
import { cameraFor, DEFAULT_VIEW, type View } from "./view";
import { applyCoat, type Coat } from "./coat";
import { guardRender, setFrameErrorHandler, useSafeFrame as useFrame } from "./safeFrame";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import type { GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import * as SkeletonUtils from "three/examples/jsm/utils/SkeletonUtils.js";
import type { Mood } from "../lib/types";
import { command, createBrain, dist, freeSpot, ROOM, setMood, setSize, setTraits, step, type BrainEvent, type BrainState, type Clip, type Command, type Personality, type Trick, type Vec } from "./brain";
import { useGltf } from "./load";
import { ADULT_SHAPE, growth, type DogModel } from "./models";
import type { Stage } from "../lib/types";
import { addFur, type FurOptions } from "./fur";
import { food, Room, type Deco } from "./Room";
import { Treat, treatKindOf, type TreatKind } from "./Treat";
import { Outdoor, SKY } from "./Outdoor";
import type { PlaceId } from "../lib/places";
import { blobShadow, tennisBall } from "./textures";
import { dressUp } from "./outfit3d";
import { Platform } from "react-native";
import { breath, carryPhase, earAngles, exert, headLead, lookPitch, newEars, newSniff, stepEars, stepSniff, sway } from "./motion";
import { bindUpAxis, gaitTimeScale, makeTrotClip, makeTurnClip, measureStride, restorePose, savePose, smoothNeckWeights, snoutYaw } from "./rigTune";

/** 撮影。frames を渡すと、そのコマ数だけ描いてから撮る（動きが画面に届くのを待つ） */
export type Capture = (frames?: number) => Promise<string | null>;
type Outfit = { collar: string | null; bandana: string | null };

export type WorldCommand = { n: number; c: Command };

type Props = {
  /** 使うモデル（段階ごとに差し替わる。src/three/models.ts） */
  model: DogModel;
  /** 成長の段階・おとなの性格・覚えた芸（ふるまいが変わる） */
  stage: Stage;
  personality?: Personality | null;
  known?: Trick[];
  /** ふるまいの中で起きたこと（呼んでも来なかった、芸を見せに来た など） */
  onEvent?: (e: BrainEvent) => void;
  /** うちに来てからの日齢（成長に使う） */
  ageDays: number;
  mood: Mood;
  /** 外から頼むこと。n が変わるたびに 1回実行する */
  cmd: WorldCommand | null;
  onPet: () => void;
  /** 犬を長押ししたとき */
  onHold?: () => void;
  onError?: (e: unknown) => void;
  /** 首輪とバンダナ */
  outfit?: Outfit;
  /** 写真を撮る関数を受け取る（撮影モード） */
  onCapture?: (capture: Capture) => void;
  /** 犬が部屋に出てきたら（モデルの読み込みが終わったら）1回呼ぶ */
  onReady?: () => void;
  /** おでかけ先（なければ部屋） */
  place?: PlaceId | null;
  /** おへやに置いたもの */
  deco?: Deco;
  /** カメラのズームと見おろす角度（省略時は既定の見え方。view.ts） */
  view?: View;
  /** 写真から読み取った毛色（塗り替え。なければ犬種モデルの色のまま。coat.ts） */
  coat?: Coat | null;
};

export function DogWorld({ model, ageDays, mood, cmd, onPet, onHold, onError, outfit, onCapture, onReady, stage, personality = null, known = [], onEvent, place = null, deco, view, coat = null }: Props) {
  // 読み終わったモデルと、その寸法（差し替え中は前のモデルのまま）
  const loaded = useGltf(model, onError);
  // 毎コマの処理で起きた例外は、アプリを落とさずに onError へ（safeFrame.ts）
  useEffect(() => {
    setFrameErrorHandler((e) => onError?.(e));
    return () => setFrameErrorHandler(null);
  }, [onError]);
  // ふるまいはモデルを差し替えても続く（眠っている間に差し替えるので、起きても同じ場所にいる）
  const outside = !!place;
  const brain = useRef<BrainState>(createBrain(outside ? "normal" : mood, growth(ageDays).size, { stage, personality, known, outside }));
  const knownKey = known.join(",");
  useEffect(() => {
    brain.current = setTraits(brain.current, { stage, personality, known, outside });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage, personality, knownKey, outside]);
  // おでかけ先はいつも昼の明るさ
  const night = !outside && (mood === "sleeping" || mood === "sleepy");
  return (
    <Canvas
      // VSM は影をぼかすために半精度の浮動小数の描画先と、重いぼかしのシェーダーを使う。
      // iPhone（expo-gl の OpenGL ES）では負担が大きく不安定になりうるので、端末では PCF のやわらかい影にする
      shadows={{ type: Platform.OS === "web" ? THREE.VSMShadowMap : THREE.PCFSoftShadowMap }}
      dpr={[1, 2]}
      camera={{ position: [0, 0.8, 1.7], fov: 42, near: 0.05, far: 30 }}
      gl={{ antialias: true }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.0;
        guardRender(gl);
      }}
      style={{ flex: 1 }}
    >
      <color attach="background" args={[place ? SKY[place].sky : night ? "#3B3A58" : "#F4E6D4"]} />
      <Environment night={night} />
      <Lights night={night} outside={outside} />
      {place ? <Outdoor place={place} /> : <Room night={night} deco={deco} />}
      {loaded ? <World key={String(loaded.spec.src)} gltf={loaded.gltf} spec={loaded.spec} brain={brain} ageDays={ageDays} mood={mood} cmd={cmd} onPet={onPet} onHold={onHold} outfit={outfit} onEvent={onEvent} onReady={onReady} view={view} coat={coat} /> : null}
      {onCapture ? <Camera onCapture={onCapture} /> : null}
    </Canvas>
  );
}

/** 撮影：いまの画面を JPEG にする（web は data URI、スマホは一時ファイルの URI） */
function Camera({ onCapture }: { onCapture: (c: Capture) => void }) {
  const { gl, scene, camera } = useThree();
  const count = useRef(0);
  const waiting = useRef<{ at: number; done: () => void }[]>([]);
  useFrame(() => {
    count.current += 1;
    waiting.current = waiting.current.filter((w) => (count.current >= w.at ? (w.done(), false) : true));
  });
  useEffect(() => {
    onCapture(async (frames = 0) => {
      try {
        if (frames > 0) await new Promise<void>((done) => waiting.current.push({ at: count.current + frames, done }));
        gl.render(scene, camera);
        if (Platform.OS === "web") return gl.domElement.toDataURL("image/jpeg", 0.88);
        const { GLView } = await import("expo-gl");
        const snap = await GLView.takeSnapshotAsync(gl.getContext() as never, { format: "jpeg", compress: 0.88 });
        return typeof snap.uri === "string" ? snap.uri : null;
      } catch {
        return null;
      }
    });
  }, [gl, scene, camera, onCapture]);
  return null;
}

/** 部屋の照り返し（金属の皿や毛のつやに映り込む、やわらかい光） */
function Environment({ night }: { night: boolean }) {
  const { gl, scene } = useThree();
  useEffect(() => {
    let env: THREE.Texture | null = null;
    try {
      const pmrem = new THREE.PMREMGenerator(gl);
      env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      pmrem.dispose();
      scene.environment = env;
    } catch {
      // 古い端末などで作れなければ、ライトだけで描く
    }
    return () => {
      scene.environment = null;
      env?.dispose();
    };
  }, [gl, scene]);
  useEffect(() => {
    scene.environmentIntensity = night ? 0.18 : 0.45;
  }, [night, scene]);
  return null;
}

function Lights({ night, outside = false }: { night: boolean; outside?: boolean }) {
  return (
    <>
      {/* args を変えると光が作り直され、全部の材質の描き方を作り直すことになる（重い）ので、値だけ変える */}
      <hemisphereLight color={outside ? "#D8ECFF" : night ? "#8EA2E0" : "#FFF6EA"} groundColor={outside ? "#7C8F5A" : night ? "#3A2E28" : "#9C7656"} intensity={outside ? 1.1 : night ? 0.75 : 0.9} />
      {/* 主な光（左上手前から。影を落とす） */}
      <directionalLight
        castShadow
        position={[-1.4, 3.0, 1.8]}
        intensity={outside ? 2.6 : night ? 0.9 : 2.0}
        color={outside ? "#FFF4E0" : night ? "#B9C6FF" : "#FFEBD2"}
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-left={-2.3}
        shadow-camera-right={2.3}
        shadow-camera-top={2.3}
        shadow-camera-bottom={-2.3}
        shadow-camera-near={0.5}
        shadow-camera-far={8}
        shadow-bias={-0.0006}
        shadow-radius={5}
        shadow-blurSamples={12}
      />
      {/* 窓からの光（夜は電気スタンドのような暖色） */}
      <pointLight position={[0.9, 1.4, -1.0]} intensity={outside ? 0 : night ? 0.9 : 1.6} distance={4.5} decay={1.6} color={night ? "#FFC27A" : "#FFFFFF"} />
      {/* 犬の輪郭を浮かせる弱い逆光 */}
      <directionalLight position={[1.5, 1.6, -2.5]} intensity={night ? 0.25 : 0.6} color="#FFF2DE" />
    </>
  );
}

const CLIP_FADE = 0.3;
/** 頭がカメラの方を見る動き */
const LOOKING: Clip[] = ["idle", "sit", "wag", "lie"];
/** 足の長さを変えたぶん体を持ち上げる骨（足先） */
const PAWS = ["handL", "handR", "footL", "footR"];

type Bones = Record<"head" | "neck" | "spine" | "chest" | "hips" | "earL" | "earR" | "forearmL" | "forearmR" | "handL" | "handR" | "shinL" | "shinR" | "footL" | "footR", THREE.Bone | undefined>;

type WorldProps = {
  gltf: GLTF;
  spec: DogModel;
  brain: React.RefObject<BrainState>;
  ageDays: number;
  mood: Mood;
  cmd: WorldCommand | null;
  onPet: () => void;
  onHold?: () => void;
  outfit?: Outfit;
  onEvent?: (e: BrainEvent) => void;
  onReady?: () => void;
  view?: View;
  coat?: Coat | null;
};

function World({ gltf, spec, brain, ageDays, mood, cmd, onPet, onHold, outfit, onEvent, onReady, view = DEFAULT_VIEW, coat = null }: WorldProps) {
  // 見え方は毎コマ読むので ref に（変えても作り直さない）
  const viewRef = useRef(view);
  useEffect(() => {
    viewRef.current = view;
  }, [view]);
  const dog = useRef<THREE.Group>(null);
  const body = useRef<THREE.Group>(null);
  const ball = useRef<THREE.Mesh>(null);
  const slipper = useRef<THREE.Group>(null);
  const shadow = useRef<THREE.Mesh>(null);
  const holder = useRef<THREE.Group>(null);
  // 見た目の日齢。日齢が大きく変わったら（成長の瞬間）、1〜2秒かけて大きくなる
  const shown = useRef(ageDays);
  // 犬種ごとの大きさ（柴犬を 1 とした全長の比）
  const breedK = spec.scale ?? 1;
  const size = growth(ageDays).size * breedK;
  const { camera } = useThree();

  const model = useMemo(() => {
    const m = SkeletonUtils.clone(gltf.scene) as THREE.Object3D;
    m.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      // 毛のやわらかい光り方（シーン）を加える
      const src = mesh.material as THREE.MeshStandardMaterial;
      mesh.material = new THREE.MeshPhysicalMaterial({
        map: src.map,
        normalMap: src.normalMap,
        normalScale: new THREE.Vector2(1.2, 1.2),
        roughness: 0.92,
        metalness: 0,
        sheen: 0.7,
        sheenRoughness: 0.55,
        sheenColor: new THREE.Color("#FFD9B0"),
        envMapIntensity: 0.7,
      });
      mesh.raycast = () => {}; // タップは見えない箱で受ける（細かい形との当たり判定は重い）
    });
    const bodies: THREE.SkinnedMesh[] = [];
    m.traverse((o) => (o as THREE.SkinnedMesh).isSkinnedMesh && bodies.push(o as THREE.SkinnedMesh));
    // 首まわりの重みをなじませる（首をひねったとき、一か所で折れたり細く伸びたりしないように）。毛の層も同じ形を使う
    for (const b of bodies) {
      const idx = ["chest", "neck", "head"].map((n) => b.skeleton.bones.findIndex((x) => x.name === n)).filter((i) => i >= 0);
      smoothNeckWeights(b.geometry, idx);
    }
    // 毛の長さは犬種ごと。0 なら毛の層を重ねない（つやのある短毛のダックスフンド）
    const fur: FurOptions = { ...FUR, length: FUR.length * (spec.fur ?? 1) };
    const shells = spec.fur === 0 ? [] : bodies.flatMap((b) => addFur(b, { ...fur, scale: spec.length / 0.42 }));
    if (spec.fur === 0)
      // 短毛：ふわっとした暖色の光り（長い毛の表現）を弱めて、黒い毛が茶色く見えないように。少しつやを足す
      bodies.forEach((b) => {
        const mat = b.material as THREE.MeshPhysicalMaterial;
        mat.sheen = 0.25;
        mat.sheenColor.set("#D8CFC6");
        mat.color.multiplyScalar(0.85);
        mat.roughness = 0.7;
      });
    // 写真から読み取った毛色に塗り替える（体と毛の殻の両方。模様の画像は書き換えない）
    if (coat && spec.coat) for (const mesh of [...bodies, ...shells]) applyCoat(mesh.material as THREE.Material, coat, spec.coat);
    m.userData.shells = shells;
    return m;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gltf, coat?.dark, coat?.mid, coat?.light]);
  const bones = useMemo(() => {
    const out: Partial<Bones> = {};
    model.traverse((o) => {
      if ((o as THREE.Bone).isBone && o.name in emptyBones) out[o.name as keyof Bones] = o as THREE.Bone;
    });
    return out as Bones;
  }, [model]);
  const rest = useMemo(() => {
    // 子犬の体つきのときの、関節の位置（成長で伸ばす元）
    const r: Partial<Record<keyof Bones, number>> = {};
    (Object.keys(bones) as (keyof Bones)[]).forEach((k) => (r[k] = bones[k]?.position.y));
    return r;
  }, [bones]);
  // 休み姿勢（足ぶみの動きを作る元）と、歩く・走る動きの歩幅の速さ（足がすべらないよう体の速さに合わせる）
  const gait = useMemo(() => {
    const rest = new Map<string, { q: THREE.Quaternion; p: THREE.Vector3 }>();
    model.traverse((o) => (o as THREE.Bone).isBone && rest.set(o.name, { q: o.quaternion.clone(), p: o.position.clone() }));
    const feet = PAWS.map((k) => bones[k as keyof Bones]).filter((x): x is THREE.Bone => !!x);
    const m: Partial<Record<Clip, { speed: number; sweep: number }>> = {};
    for (const clip of gltf.animations) if (clip.name === "walk" || clip.name === "run") m[clip.name as Clip] = measureStride(model, clip, feet);
    // 小走りは歩きと同じ足の振り（運ぶ順番だけ違う）なので、歩幅の速さも同じ
    const stride: Partial<Record<Clip, number>> = { walk: m.walk?.speed, trot: m.walk?.speed, run: m.run?.speed };
    // 走る動き（ギャロップ）は床に着いている間が短く測りにくいので、歩く動きとの足の振り幅の比で見積もる
    if (!stride.run && stride.walk && m.walk?.sweep && m.run?.sweep) stride.run = (stride.walk * m.run.sweep) / m.walk.sweep;
    // 測るときに動かした骨を休み姿勢に戻す
    model.traverse((o) => {
      const r = rest.get(o.name);
      if (r && (o as THREE.Bone).isBone) {
        o.quaternion.copy(r.q);
        o.position.copy(r.p);
      }
    });
    const walk = gltf.animations.find((c) => c.name === "walk");
    // 生成したモデルは頭が少し横を向いたままのことがある（柴犬の子犬は右へ 27° ほど）。まっすぐ前を向くように首と頭で戻す
    let skinned: THREE.SkinnedMesh | null = null;
    model.traverse((o) => {
      if (!skinned && (o as THREE.SkinnedMesh).isSkinnedMesh) skinned = o as THREE.SkinnedMesh;
    });
    let straighten: { neck: THREE.Quaternion; head: THREE.Quaternion } | null = null;
    if (skinned) {
      const yaw = snoutYaw(skinned);
      const na = bindUpAxis(skinned, "neck");
      const ha = bindUpAxis(skinned, "head");
      const fix = -THREE.MathUtils.clamp(yaw, -0.6, 0.6);
      if (Math.abs(yaw) > 0.09 && na && ha)
        straighten = { neck: new THREE.Quaternion().setFromAxisAngle(na, fix * 0.5), head: new THREE.Quaternion().setFromAxisAngle(ha, fix * 0.5) };
    }
    return { rest, stride, turn: walk ? makeTurnClip(walk, rest) : null, trot: walk ? makeTrotClip(walk, rest) : null, straighten };
  }, [gltf, model, bones]);
  const mixer = useMemo(() => new THREE.AnimationMixer(model), [model]);
  const actions = useMemo(() => {
    const out: Partial<Record<Clip, THREE.AnimationAction>> = {};
    for (const clip of gltf.animations) out[clip.name as Clip] = mixer.clipAction(clip);
    if (gait.turn) out.turn = mixer.clipAction(gait.turn);
    if (gait.trot) out.trot = mixer.clipAction(gait.trot);
    return out;
  }, [gltf, mixer, gait]);
  // 足す回転の前の、動きそのものの姿勢（骨 → 回転）
  const pose = useRef(new Map<THREE.Bone, THREE.Quaternion>());
  // 毎コマの小さな動き（呼吸・ゆれ・耳）の状態
  const [seed] = useState(() => Math.random() * 10); // 犬ごとに、ゆれ方を少しずつ変える
  const life = useRef({ exert: 0, still: 0, pitch: 0, speed: 0, prev: null as Vec | null, ears: newEars(), seed, sniff: newSniff(), sniffAmt: 0 });
  const playing = useRef<Clip | null>(null);
  useEffect(() => dressUp(model, outfit ?? { collar: null, bandana: null }), [model, outfit?.collar, outfit?.bandana]);

  // ボール（床にある / くわえている / 飛んでいる）
  const ballState = useRef<{ mode: "floor" | "mouth" | "fly"; at: Vec; from?: THREE.Vector3; t?: number }>({ mode: "floor", at: { x: 0.7, z: -0.85 } });
  const [bubbles, setBubbles] = useState(0);
  const look = useRef({ target: new THREE.Vector3(0, 0.2, 0), amount: 0, lift: 0, yaw: 0, glance: 0, glanceUntil: 0, nextGlance: 3 });
  // おやつ（置いてから食べ終わるまで、口もとの前の床に見せる）
  const treat = useRef<THREE.Group>(null);
  const treatState = useRef<{ left: number; t: number } | null>(null);
  // 最後に渡したおやつの種類（命令が来たときに描画中に合わせる。React の「前の props から state を直す」書き方）
  const [treatKind, setTreatKind] = useState<TreatKind>("biscuit");
  const [seenCmd, setSeenCmd] = useState(cmd?.n);
  if (cmd && cmd.n !== seenCmd) {
    setSeenCmd(cmd.n);
    if (cmd.c.type === "treat") setTreatKind(treatKindOf(cmd.c.snack));
  }

  useEffect(() => {
    brain.current = setMood(brain.current, mood);
  }, [mood, brain]);

  useEffect(() => {
    onReady?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!cmd) return;
    const c = cmd.c;
    if (c.type === "feed") food.amount = 1;
    if (c.type === "treat") {
      treatState.current = { left: 1, t: 0 };
    }
    if (c.type === "play") ballState.current = { mode: "fly", at: freeSpot(c.ball, size), from: new THREE.Vector3(camera.position.x, 0.9, camera.position.z - 0.3), t: 0 };
    brain.current = command(brain.current, c);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cmd?.n]);

  const handle = (e: BrainEvent) => {
    if (e === "ateFood") food.amount = 0;
    if (e === "ateTreat") treatState.current = null;
    if (e === "pickBall") ballState.current = { mode: "mouth", at: brain.current.pos };
    if (e === "dropBall") {
      const b = brain.current;
      ballState.current = { mode: "floor", at: { x: b.pos.x + Math.sin(b.yaw) * 0.3 * size, z: b.pos.z + Math.cos(b.yaw) * 0.3 * size } };
    }
    if (e === "bubbles") setBubbles((n) => n + 1);
    onEvent?.(e);
  };

  const tmp = useMemo(() => ({ v: new THREE.Vector3(), q: new THREE.Quaternion(), q2: new THREE.Quaternion(), up: new THREE.Vector3(0, 1, 0), fwd: new THREE.Vector3(), left: new THREE.Vector3(), dir: new THREE.Vector3() }), []);

  // 動きが重い端末では、毛の層を半分に減らす（最初の数秒の描画時間で判断）
  const perf = useRef({ t: 0, frames: 0, done: false });
  useFrame((_, dtRaw) => {
    const P = perf.current;
    if (!P.done) {
      P.t += dtRaw;
      P.frames++;
      if (P.t > 4) {
        P.done = true;
        if (P.t / P.frames > 1 / 30) (model.userData.shells as THREE.Object3D[]).forEach((sh, i) => (sh.visible = i % 2 === 1));
      }
    }
  });
  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.1);
    // 見た目の日齢を本当の日齢へ近づける（ふだんは一瞬、成長の瞬間は 1〜2秒）
    shown.current += (ageDays - shown.current) * Math.min(1, dt * 2.2);
    if (Math.abs(ageDays - shown.current) < 1e-3) shown.current = ageDays;
    const g = growth(shown.current);
    const size = g.size * breedK;
    const adultNow = g.adult;
    // このモデルの体つきからの差（おとなのモデルで若い姿を出すときはマイナス）
    const adult = THREE.MathUtils.clamp((adultNow - spec.adult) / (spec.adult < 1 ? 1 - spec.adult : 1), -0.6, 1);
    holder.current?.scale.setScalar((size * 0.42) / spec.length);
    if (Math.abs(brain.current.size - size) > 0.005) brain.current = setSize(brain.current, size);
    const r = step(brain.current, dt);
    brain.current = r.b;
    r.events.forEach(handle);
    const b = r.b;

    // 動きの切り替え（なめらかに混ぜる）
    if (playing.current !== b.clip) {
      const next = actions[b.clip] ?? (b.clip === "turn" || b.clip === "trot" ? actions.walk : undefined);
      const prev = playing.current ? actions[playing.current] : undefined;
      if (next) {
        // 歩く⇔走る⇔足ぶみは、足の運びを引きついで少し長めに混ぜる（足がばたつかない）
        const phase = prev ? carryPhase(playing.current, b.clip, prev.time / Math.max(1e-3, prev.getClip().duration)) : 0;
        const gaitSwap = phase > 0 || (prev && carryPhase(playing.current, b.clip, 0.5) > 0);
        next.reset().setEffectiveWeight(1).fadeIn(prev ? (gaitSwap ? 0.4 : CLIP_FADE) : 0).play();
        seek(next, phase * next.getClip().duration);
        prev?.fadeOut(gaitSwap ? 0.4 : CLIP_FADE);
      }
      playing.current = b.clip;
    }
    // 食べている間、皿の中身が少しずつ減る
    if (b.clip === "eat" && food.amount > 0 && dist(b.pos, ROOM.bowl) < 0.6) food.amount = Math.max(0.08, food.amount - dt / 4.5);

    // 足の動きの速さ。歩く・走るは体が実際に進んだ速さに合わせる（足が床をすべって見えないように）。
    // ほかは、大きくなるほど少しゆっくり
    const Lf = life.current;
    const moved = Lf.prev ? dist(b.pos, Lf.prev) / Math.max(dt, 1e-3) : 0;
    Lf.prev = b.pos;
    Lf.speed += (moved - Lf.speed) * Math.min(1, dt * 8);
    const holderScale = (size * 0.42) / spec.length;
    const slow = 1 / Math.sqrt(size);
    const cur = actions[b.clip] ?? (b.clip === "turn" || b.clip === "trot" ? actions.walk : undefined);
    cur?.setEffectiveTimeScale(b.clip === "walk" || b.clip === "trot" || b.clip === "run" ? gaitTimeScale(Lf.speed, gait.stride[b.clip] ?? 0, holderScale, slow) : slow);
    // 毎コマ上に足している回転（見る向き・呼吸・ゆれ・耳）を、いったん元の動きの姿勢に戻してから動きを進める。
    // three.js の mixer は、値が前のコマと同じ骨（動かない骨）を書き直さないので、戻さないと足した回転がたまっていく
    restorePose(pose.current);
    mixer.update(dt);
    savePose(pose.current, ADDITIVE.map((k) => bones[k]));
    // 頭の向きのくせを直す（休み姿勢で横を向いているモデル）
    if (gait.straighten) {
      bones.neck?.quaternion.multiply(gait.straighten.neck);
      bones.head?.quaternion.multiply(gait.straighten.head);
    }
    model.updateMatrixWorld(true);
    const before = lowestPaw(bones, tmp.v);

    // 体つき：頭は小さく、首・胴・足は長く（成長に合わせて）
    const lerp = (a: number) => 1 + (a - 1) * adult;
    bones.head?.scale.setScalar(lerp(ADULT_SHAPE.head));
    setLen(bones.head, rest.head, lerp(ADULT_SHAPE.neck));
    setLen(bones.chest, rest.chest, lerp(ADULT_SHAPE.body));
    for (const k of ["forearmL", "forearmR", "handL", "handR", "shinL", "shinR", "footL", "footR"] as const) setLen(bones[k], rest[k], lerp(ADULT_SHAPE.leg));

    // 見ている方へ頭を向ける（カメラ＝飼い主の方）
    const toCam = Math.atan2(camera.position.x - b.pos.x, camera.position.z - b.pos.z);
    const off = Math.atan2(Math.sin(toCam - b.yaw), Math.cos(toCam - b.yaw));
    const want = LOOKING.includes(b.clip) && Math.abs(off) < 1.9 ? 1 : 0;
    const L = look.current;
    L.amount += (want - L.amount) * Math.min(1, dt * 3);
    // ときどき、よそ見をする（じっと同じ所を見続けると人形っぽい）
    if (want && b.t > L.nextGlance) {
      L.glance = (Math.random() < 0.5 ? -1 : 1) * (0.3 + Math.random() * 0.4);
      L.glanceUntil = b.t + 0.7 + Math.random() * 1.0;
      L.nextGlance = b.t + 3 + Math.random() * 4;
    }
    const glance = b.t < L.glanceUntil ? L.glance : 0;
    // ふり向きは胸・首・頭に分けて少しずつ。首だけで大きくひねると、首の肉がつぶれて細く見える
    // 向きの変化はなめらかに、速さにも上限をつける（体が回ったときに首がくるっと回って見えないように）
    // 歩いて向きを変えるときは、頭が先に行き先を向く（体はあとから追う）
    const task = b.queue[0];
    const goal = task?.kind === "go" ? task.to : task?.kind === "rest" && task.turning ? task.face : undefined;
    const lead = goal && (b.clip === "walk" || b.clip === "trot" || b.clip === "run" || b.clip === "turn") ? headLead(b.yaw, Math.atan2(goal.x - b.pos.x, goal.z - b.pos.z)) : 0;
    const aim = THREE.MathUtils.clamp(off + glance, -0.8, 0.8) * L.amount + lead * (1 - L.amount);
    const dYaw = THREE.MathUtils.clamp((aim - L.yaw) * Math.min(1, dt * 5), -2.2 * dt, 2.2 * dt);
    L.yaw += dYaw;
    const turn = L.yaw;
    rotateWorld(bones.chest, tmp.up, turn * 0.15, tmp);
    rotateWorld(bones.neck, tmp.up, turn * 0.35, tmp);
    rotateWorld(bones.head, tmp.up, turn * 0.5, tmp);
    // 首をかしげる（頭の骨は前向きが +Y なので、Y まわりに回すと首をかしげる）
    const tiltLeft = b.fx.tilt - b.t;
    if (tiltLeft > 0 && bones.head) bones.head.rotateY(0.42 * Math.min(1, tiltLeft * 3, (1.6 - tiltLeft) * 4 + 0.2));

    // ---- 生きている感じを足す（アニメーションの上に小さく）
    const fwd = tmp.fwd.set(Math.sin(b.yaw), 0, Math.cos(b.yaw));
    const left = tmp.left.set(-Math.cos(b.yaw), 0, Math.sin(b.yaw)); // この軸で＋に回すと鼻先が上がる
    // 呼吸：走ったあとはハアハアと速く
    Lf.exert = exert(Lf.exert, b.clip === "run", dt);
    const br = breath(b.t, Lf.exert);
    rotateWorld(bones.chest, left, br, tmp);
    rotateWorld(bones.spine, left, -br * 0.5, tmp);
    // 止まっているときの小さなゆれ（重心の移動・頭の小さな動き）。じっと固まると人形っぽい
    const still = b.clip === "idle" || b.clip === "sit" || b.clip === "wag" || b.clip === "lie" || b.clip === "eat" ? 1 : 0;
    Lf.still += (still - Lf.still) * Math.min(1, dt * 2);
    if (Lf.still > 0.01) {
      const sw = sway(b.t, Lf.seed);
      rotateWorld(bones.hips, fwd, sw.roll * Lf.still, tmp);
      rotateWorld(bones.chest, fwd, -sw.roll * 0.6 * Lf.still, tmp);
      rotateWorld(bones.head, tmp.up, sw.yaw * Lf.still, tmp);
      rotateWorld(bones.head, left, sw.pitch * Lf.still, tmp);
    }
    // カメラ（飼い主）の方を見るときは、顔も少し上げる。首 4・頭 6 の割合で
    let pitchWant = 0;
    if (bones.head && L.amount > 0.01) {
      bones.head.getWorldPosition(tmp.v);
      pitchWant = lookPitch(tmp.v.y, camera.position.y, Math.hypot(camera.position.x - tmp.v.x, camera.position.z - tmp.v.z)) * 0.7 * L.amount;
    }
    Lf.pitch += THREE.MathUtils.clamp((pitchWant - Lf.pitch) * Math.min(1, dt * 4), -1.5 * dt, 1.5 * dt);
    // 上げる軸は「カメラへの向き」に直角な横の軸（体の横の軸だと、横を向いているときに首がねじれて見える）
    const toCamDir = tmp.dir.set(camera.position.x - b.pos.x, 0, camera.position.z - b.pos.z);
    const pitchAxis = toCamDir.lengthSq() > 1e-6 ? toCamDir.normalize().cross(tmp.up) : left;
    rotateWorld(bones.neck, pitchAxis, Lf.pitch * 0.4, tmp);
    rotateWorld(bones.head, pitchAxis, Lf.pitch * 0.6, tmp);
    // においを嗅ぐ：ゆっくり歩いているときや立っているとき、ときどき鼻を床へ。走る・飼い主を見る・物をくわえているときはしない
    const canSniff = (b.clip === "walk" || b.clip === "idle") && L.amount < 0.2 && !b.carrying && ballState.current.mode !== "mouth" && Lf.exert < 0.3;
    Lf.sniff = stepSniff(Lf.sniff, b.t, canSniff, Math.random);
    Lf.sniffAmt += ((b.t < Lf.sniff.until ? 1 : 0) - Lf.sniffAmt) * Math.min(1, dt * 3);
    if (Lf.sniffAmt > 0.01) {
      const k = Lf.sniffAmt;
      rotateWorld(bones.neck, left, -0.38 * k, tmp);
      rotateWorld(bones.head, left, -0.22 * k, tmp);
      // くんくん：鼻先が小さく速く左右に動く
      rotateWorld(bones.head, tmp.up, 0.06 * k * Math.sin(b.t * 17), tmp);
    }
    // 耳：ときどき片方がピクッと動く（立ち耳の犬だけ。たれ耳の犬は耳の骨がない）
    if (bones.earL || bones.earR) {
      Lf.ears = stepEars(Lf.ears, b.t, Math.random);
      const [el, er] = earAngles(Lf.ears, b.t, b.clip === "sleep" ? 0.15 : 0.35);
      rotateWorld(bones.earL, left, el, tmp);
      rotateWorld(bones.earR, left, er, tmp);
    }

    // 足を伸ばしたぶん、床にめり込まないよう持ち上げる
    model.updateMatrixWorld(true);
    const after = lowestPaw(bones, tmp.v);
    const lift = Math.max(0, before - after) / size;
    L.lift += (lift - L.lift) * Math.min(1, dt * 10);

    // ベッドの上ではクッションの厚みぶん高い。ふち（高さ16cmほど）をまたぐ所では、ぴょんと越える
    const rBed = dist(b.pos, ROOM.bed);
    const onBed = Math.max(0, 1 - Math.max(0, rBed - 0.18) / 0.15);
    const hop = !b.outside && rBed > 0.26 && rBed < 0.52 ? 0.14 * Math.sin((Math.PI * (rBed - 0.26)) / 0.26) : 0;
    const floorY = Math.max(0.05 * onBed, hop);

    if (dog.current && body.current) {
      dog.current.position.set(b.pos.x, floorY, b.pos.z);
      dog.current.rotation.y = b.yaw;
      body.current.position.y = L.lift * size;
      // よろける（あかちゃん）
      const wob = b.fx.wobble - b.t;
      body.current.rotation.z = wob > 0 ? Math.sin(wob * 16) * 0.14 * Math.min(1, wob * 2) : 0;
    }
    // スリッパ（くわえているときは口もと）
    if (slipper.current) {
      if (b.carrying && bones.head) {
        bones.head.getWorldPosition(tmp.v);
        bones.head.getWorldQuaternion(tmp.q);
        const fwd = new THREE.Vector3(0, 1, 0).applyQuaternion(tmp.q).multiplyScalar(0.08 * size);
        slipper.current.position.copy(tmp.v).add(fwd).add(new THREE.Vector3(0, -0.045 * size, 0));
        slipper.current.rotation.set(0.5, b.yaw + Math.PI / 2, 0);
      } else {
        slipper.current.position.set(b.slipper.x, 0, b.slipper.z);
        slipper.current.rotation.set(0, 0.7, 0);
      }
    }
    if (shadow.current) {
      const s = b.clip === "lie" || b.clip === "sleep" ? 1.15 : 1;
      shadow.current.scale.set(0.34 * size * s, 0.62 * size * s, 1);
    }

    // ボール
    const bs = ballState.current;
    if (ball.current) {
      if (bs.mode === "mouth" && bones.head) {
        // 頭の骨の先（鼻先の少し下）に置く
        bones.head.getWorldPosition(tmp.v);
        bones.head.getWorldQuaternion(tmp.q);
        const fwd = new THREE.Vector3(0, 1, 0).applyQuaternion(tmp.q).multiplyScalar(0.085 * size);
        ball.current.position.copy(tmp.v).add(fwd).add(new THREE.Vector3(0, -0.035 * size, 0));
      } else if (bs.mode === "fly" && bs.from) {
        bs.t = (bs.t ?? 0) + dt / 0.8;
        const k = Math.min(1, bs.t);
        const x = THREE.MathUtils.lerp(bs.from.x, bs.at.x, k);
        const z = THREE.MathUtils.lerp(bs.from.z, bs.at.z, k);
        // 放物線で飛んで、床で2回はねる
        const y = k < 0.7 ? THREE.MathUtils.lerp(bs.from.y, BALL_R, k / 0.7) + Math.sin((k / 0.7) * Math.PI) * 0.45 : BALL_R + Math.abs(Math.sin(((k - 0.7) / 0.3) * Math.PI * 2)) * 0.08 * (1 - k);
        ball.current.position.set(x, y, z);
        ball.current.rotation.x += dt * 9;
        if (k >= 1) ballState.current = { mode: "floor", at: bs.at };
      } else {
        ball.current.position.set(bs.at.x, BALL_R, bs.at.z);
      }
    }

    // おやつ：置いたら少し上から落ちて、食べている間に小さくなる
    const ts = treatState.current;
    if (treat.current) {
      treat.current.visible = !!ts;
      if (ts) {
        ts.t += dt;
        if (b.clip === "eat") ts.left = Math.max(0, ts.left - dt / 1.2);
        const drop = Math.max(0, 1 - ts.t / 0.35);
        const k = (0.35 + 0.65 * ts.left) * (0.6 + 0.3 * size);
        treat.current.position.set(ROOM.front.x, drop * drop * 0.3, ROOM.front.z + 0.12 * size);
        treat.current.scale.setScalar(k);
        treat.current.rotation.y = 0.3;
      }
    }

    // カメラは犬を追いかける（大きく見えるように近め。成長に合わせて引く）。ズームと見おろす角度は view.ts。
    // 追いかける速さは以前（1.6）だと遅れて見えたので速めに。見る先は位置より少し速く追う
    const cam = cameraFor(b.pos, size, floorY, viewRef.current);
    camera.position.lerp(tmp.v.set(cam.position.x, cam.position.y, cam.position.z), Math.min(1, dt * 4));
    L.target.lerp(new THREE.Vector3(cam.target.x, cam.target.y, cam.target.z), Math.min(1, dt * 6));
    camera.lookAt(L.target);
  });

  // 犬：タップでなでる・長押しで「しつけ」
  const hold = useRef<{ timer: ReturnType<typeof setTimeout> | null; fired: boolean }>({ timer: null, fired: false });
  const tapDog = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    const h = hold.current;
    h.fired = false;
    if (h.timer) clearTimeout(h.timer);
    if (!onHold) return onPet();
    h.timer = setTimeout(() => {
      h.timer = null;
      h.fired = true;
      onHold();
    }, 550);
  };
  const releaseDog = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    const h = hold.current;
    if (!h.timer) return;
    clearTimeout(h.timer);
    h.timer = null;
    if (!h.fired) onPet();
  };
  const leaveDog = () => {
    const h = hold.current;
    if (h.timer) clearTimeout(h.timer);
    h.timer = null;
  };
  const tapFloor = (e: ThreeEvent<PointerEvent>) => {
    brain.current = command(brain.current, { type: "call", at: { x: e.point.x, z: e.point.z } });
  };
  const ballTex = tennisBall();

  return (
    <>
      {/* 床のタップ（見えない板） */}
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.006, 0]} onPointerDown={tapFloor} visible={false}>
        <planeGeometry args={[4.4, 3.4]} />
        <meshBasicMaterial />
      </mesh>
      <group ref={dog}>
        {/* 足元のやわらかい影（接地感） */}
        <mesh ref={shadow} rotation-x={-Math.PI / 2} position={[0, 0.003, 0]} renderOrder={1}>
          <planeGeometry args={[1, 1]} />
          <meshBasicMaterial map={blobShadow()} transparent opacity={0.45} depthWrite={false} toneMapped={false} />
        </mesh>
        <group ref={body}>
          <group ref={holder}>
            <primitive object={model} />
          </group>
        </group>
        {/* なでる判定（体より少し大きめの透明な箱） */}
        <mesh position={[0, 0.2 * size, 0]} onPointerDown={tapDog} onPointerUp={releaseDog} onPointerLeave={leaveDog} visible={false}>
          <boxGeometry args={[0.34 * size, 0.44 * size, 0.58 * size]} />
          <meshBasicMaterial />
        </mesh>
      </group>
      <Slipper ref={slipper} />
      <Treat ref={treat} kind={treatKind} />
      <mesh ref={ball} castShadow>
        <sphereGeometry args={[BALL_R, 32, 20]} />
        <meshStandardMaterial map={ballTex} roughness={0.95} />
      </mesh>
      {bubbles ? <Bubbles key={bubbles} brain={brain} size={size} /> : null}
    </>
  );
}

const BALL_R = 0.034;
/** 毛皮の設定（子犬のふわふわの毛。長さはモデルの単位で、全長 0.42 に対して） */
// 毛は細かく（density）、少し短く。粗いと横や斜めから見たとき毛の塊が平たい鱗のように見えた（ペラペラ）
const FUR: FurOptions = { layers: 14, length: 0.0088, density: 2.4 };
const emptyBones: Record<keyof Bones, true> = { head: true, neck: true, spine: true, chest: true, hips: true, earL: true, earR: true, forearmL: true, forearmR: true, handL: true, handR: true, shinL: true, shinR: true, footL: true, footR: true };

/** 骨の付け根の位置を、元の長さの k 倍にする（関節の位置をずらして伸ばす） */
function setLen(bone: THREE.Bone | undefined, restY: number | undefined, k: number) {
  if (bone && restY != null) bone.position.y = restY * k;
}

/** 世界の軸まわりに骨を回す（親の向きを考えて、骨の座標に直す） */
function rotateWorld(bone: THREE.Bone | undefined, axis: THREE.Vector3, angle: number, t: { q: THREE.Quaternion; q2: THREE.Quaternion }) {
  if (!bone || !bone.parent || Math.abs(angle) < 1e-4) return;
  bone.parent.getWorldQuaternion(t.q);
  const local = axis.clone().applyQuaternion(t.q.invert());
  t.q2.setFromAxisAngle(local, angle);
  bone.quaternion.premultiply(t.q2);
}

/** 毎コマ回転を足す骨 */
const ADDITIVE = ["hips", "spine", "chest", "neck", "head", "earL", "earR"] as const;

/** 動きの再生位置を変える（足の運びを引きつぐとき） */
function seek(action: THREE.AnimationAction, time: number) {
  action.time = time;
}

function lowestPaw(bones: Bones, v: THREE.Vector3) {
  let min = Infinity;
  for (const k of PAWS) {
    const bone = bones[k as keyof Bones];
    if (!bone) continue;
    bone.getWorldPosition(v);
    min = Math.min(min, v.y);
  }
  return min === Infinity ? 0 : min;
}

/** おふろの泡。犬のまわりにふわふわ浮かんで消える */
function Bubbles({ brain, size }: { brain: React.RefObject<BrainState>; size: number }) {
  const group = useRef<THREE.Group>(null);
  const seeds = useMemo(
    () => Array.from({ length: 26 }, () => ({ a: Math.random() * Math.PI * 2, r: 0.08 + Math.random() * 0.14, y: 0.1 + Math.random() * 0.22, s: 0.018 + Math.random() * 0.03, v: 0.04 + Math.random() * 0.09 })),
    [],
  );
  const t = useRef(0);
  useFrame((_, dt) => {
    t.current += dt;
    const g = group.current;
    if (!g) return;
    const b = brain.current;
    g.position.set(b.pos.x, 0, b.pos.z);
    g.children.forEach((c, i) => {
      const sd = seeds[i];
      c.position.set(Math.cos(sd.a + t.current * 0.5) * sd.r * size, (sd.y + t.current * sd.v) * size, Math.sin(sd.a + t.current * 0.5) * sd.r * size);
      const fade = Math.max(0, 1 - Math.max(0, t.current - 2.6) / 1.2);
      c.scale.setScalar(sd.s * size * fade + 1e-4);
    });
    g.visible = t.current < 4;
  });
  return (
    <group ref={group}>
      {seeds.map((_, i) => (
        <mesh key={i}>
          <sphereGeometry args={[1, 16, 12]} />
          <meshPhysicalMaterial color="#FFFFFF" transparent opacity={0.35} roughness={0.05} metalness={0} iridescence={1} iridescenceIOR={1.3} envMapIntensity={1.5} depthWrite={false} />
        </mesh>
      ))}
    </group>
  );
}

/** 玄関のスリッパ（やんちゃ期の子がくわえて逃げる） */
function Slipper({ ref }: { ref: React.Ref<THREE.Group> }) {
  return (
    <group ref={ref}>
      {/* 底 */}
      <mesh position={[0, 0.008, 0]} castShadow receiveShadow scale={[0.05, 0.008, 0.12]}>
        <sphereGeometry args={[1, 20, 10]} />
        <meshStandardMaterial color="#8E7B6A" roughness={0.9} />
      </mesh>
      {/* 甲（ふわふわの布） */}
      <mesh position={[0, 0.018, 0.04]} castShadow scale={[0.048, 0.022, 0.06]}>
        <sphereGeometry args={[1, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color="#F2B8C6" roughness={1} />
      </mesh>
    </group>
  );
}
