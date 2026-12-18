/**
 * 3Dの部屋と犬。犬のふるまいは brain.ts が決め、ここでは描画と、タップの受け付けだけをする。
 * - 犬をタップ → なでる（onPet）・長押し → onHold（しつけのメニュー）
 * - 床をタップ → そこへ呼ぶ
 * - お世話（command）→ ごはん皿へ走る、ボールを取ってくる、泡だらけになってぶるぶる…
 * - 日齢に合わせて、大きさと体つき（頭・足・胴の比率）が少しずつ変わる
 */
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import type { GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import * as SkeletonUtils from "three/examples/jsm/utils/SkeletonUtils.js";
import type { Mood } from "../lib/types";
import { command, createBrain, dist, ROOM, setMood, setSize, setTraits, step, type BrainEvent, type BrainState, type Clip, type Command, type Personality, type Trick, type Vec } from "./brain";
import { useGltf } from "./load";
import { ADULT_SHAPE, growth, type DogModel } from "./models";
import type { Stage } from "../lib/types";
import { addFur, type FurOptions } from "./fur";
import { recolor } from "./recolor";
import { food, Room, type Deco } from "./Room";
import { Outdoor, SKY } from "./Outdoor";
import type { PlaceId } from "../lib/places";
import { blobShadow, tennisBall } from "./textures";
import { dressUp } from "./outfit3d";
import { Platform } from "react-native";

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
};

export function DogWorld({ model, ageDays, mood, cmd, onPet, onHold, onError, outfit, onCapture, onReady, stage, personality = null, known = [], onEvent, place = null, deco }: Props) {
  // 読み終わったモデルと、その寸法（差し替え中は前のモデルのまま）
  const loaded = useGltf(model, onError);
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
      shadows={{ type: THREE.VSMShadowMap }}
      dpr={[1, 2]}
      camera={{ position: [0, 0.8, 1.7], fov: 42, near: 0.05, far: 30 }}
      gl={{ antialias: true }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.0;
      }}
      style={{ flex: 1 }}
    >
      <color attach="background" args={[place ? SKY[place].sky : night ? "#3B3A58" : "#F4E6D4"]} />
      <Environment night={night} />
      <Lights night={night} outside={outside} />
      {place ? <Outdoor place={place} /> : <Room night={night} deco={deco} />}
      {loaded ? <World key={`${loaded.spec.src}-${loaded.spec.look?.id ?? ""}`} gltf={loaded.gltf} spec={loaded.spec} brain={brain} ageDays={ageDays} mood={mood} cmd={cmd} onPet={onPet} onHold={onHold} outfit={outfit} onEvent={onEvent} onReady={onReady} /> : null}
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

type Bones = Record<"earL" | "earR" | "head" | "neck" | "spine" | "chest" | "forearmL" | "forearmR" | "handL" | "handR" | "shinL" | "shinR" | "footL" | "footR", THREE.Bone | undefined>;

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
};

function World({ gltf, spec, brain, ageDays, mood, cmd, onPet, onHold, outfit, onEvent, onReady }: WorldProps) {
  const dog = useRef<THREE.Group>(null);
  const body = useRef<THREE.Group>(null);
  const ball = useRef<THREE.Mesh>(null);
  const slipper = useRef<THREE.Group>(null);
  const shadow = useRef<THREE.Mesh>(null);
  const holder = useRef<THREE.Group>(null);
  // 見た目の日齢。日齢が大きく変わったら（成長の瞬間）、1〜2秒かけて大きくなる
  const shown = useRef(ageDays);
  const { size } = growth(ageDays);
  const { camera } = useThree();

  // 犬種ごとの形と色の調整（その犬種のモデルが届くまでの仮）
  const kind = spec.look;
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
      if (kind?.ramp) recolor(mesh.material, kind.ramp);
      mesh.raycast = () => {}; // タップは見えない箱で受ける（細かい形との当たり判定は重い）
    });
    const bodies: THREE.SkinnedMesh[] = [];
    m.traverse((o) => (o as THREE.SkinnedMesh).isSkinnedMesh && bodies.push(o as THREE.SkinnedMesh));
    const fur: FurOptions = { ...FUR, length: FUR.length * (kind?.fur?.length ?? 1), density: FUR.density * (kind?.fur?.density ?? 1), ramp: kind?.ramp };
    const shells = bodies.flatMap((b) => addFur(b, { ...fur, scale: spec.length / 0.42 }));
    m.userData.shells = shells;
    return m;
  }, [gltf]);
  const bones = useMemo(() => {
    const out: Partial<Bones> = {};
    model.traverse((o) => {
      if ((o as THREE.Bone).isBone && o.name in emptyBones) out[o.name as keyof Bones] = o as THREE.Bone;
    });
    return out as Bones;
  }, [model]);
  const ears = useMemo(() => makeEars(bones, kind?.ears, kind?.ramp), [bones, kind]);
  const rest = useMemo(() => {
    // 子犬の体つきのときの、関節の位置（成長で伸ばす元）
    const r: Partial<Record<keyof Bones, number>> = {};
    (Object.keys(bones) as (keyof Bones)[]).forEach((k) => (r[k] = bones[k]?.position.y));
    return r;
  }, [bones]);
  const mixer = useMemo(() => new THREE.AnimationMixer(model), [model]);
  const actions = useMemo(() => {
    const out: Partial<Record<Clip, THREE.AnimationAction>> = {};
    for (const clip of gltf.animations) out[clip.name as Clip] = mixer.clipAction(clip);
    return out;
  }, [gltf, mixer]);
  const playing = useRef<Clip | null>(null);
  useEffect(() => dressUp(model, outfit ?? { collar: null, bandana: null }), [model, outfit?.collar, outfit?.bandana]);

  // ボール（床にある / くわえている / 飛んでいる）
  const ballState = useRef<{ mode: "floor" | "mouth" | "fly"; at: Vec; from?: THREE.Vector3; t?: number }>({ mode: "floor", at: { x: 0.7, z: -0.85 } });
  const [bubbles, setBubbles] = useState(0);
  const look = useRef({ target: new THREE.Vector3(0, 0.2, 0), amount: 0, lift: 0 });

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
    if (c.type === "play") ballState.current = { mode: "fly", at: c.ball, from: new THREE.Vector3(camera.position.x, 0.9, camera.position.z - 0.3), t: 0 };
    brain.current = command(brain.current, c);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cmd?.n]);

  const handle = (e: BrainEvent) => {
    if (e === "ateFood") food.amount = 0;
    if (e === "pickBall") ballState.current = { mode: "mouth", at: brain.current.pos };
    if (e === "dropBall") {
      const b = brain.current;
      ballState.current = { mode: "floor", at: { x: b.pos.x + Math.sin(b.yaw) * 0.3 * size, z: b.pos.z + Math.cos(b.yaw) * 0.3 * size } };
    }
    if (e === "bubbles") setBubbles((n) => n + 1);
    onEvent?.(e);
  };

  const tmp = useMemo(() => ({ v: new THREE.Vector3(), q: new THREE.Quaternion(), q2: new THREE.Quaternion(), up: new THREE.Vector3(0, 1, 0) }), []);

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
    const { size, adult: adultNow } = growth(shown.current);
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
      const next = actions[b.clip];
      const prev = playing.current ? actions[playing.current] : undefined;
      if (next) {
        next.reset().setEffectiveWeight(1).fadeIn(prev ? CLIP_FADE : 0).play();
        prev?.fadeOut(CLIP_FADE);
      }
      playing.current = b.clip;
    }
    // 食べている間、皿の中身が少しずつ減る
    if (b.clip === "eat" && food.amount > 0 && dist(b.pos, ROOM.bowl) < 0.6) food.amount = Math.max(0.08, food.amount - dt / 4.5);

    // 大きくなると歩幅が広がるので、足の動きを少しゆっくりにする
    mixer.update(dt / Math.sqrt(size));
    model.updateMatrixWorld(true);
    const before = lowestPaw(bones, tmp.v);

    // 体つき：頭は小さく、首・胴・足は長く（成長に合わせて）
    const lerp = (a: number) => 1 + (a - 1) * adult;
    const sh = kind?.shape ?? {};
    bones.head?.scale.setScalar(lerp(ADULT_SHAPE.head) * (sh.head ?? 1));
    setLen(bones.head, rest.head, lerp(ADULT_SHAPE.neck) * (sh.neck ?? 1));
    setLen(bones.chest, rest.chest, lerp(ADULT_SHAPE.body) * (sh.body ?? 1));
    setLen(bones.spine, rest.spine, sh.body ?? 1);
    for (const k of ["forearmL", "forearmR", "handL", "handR", "shinL", "shinR", "footL", "footR"] as const) setLen(bones[k], rest[k], lerp(ADULT_SHAPE.leg) * (sh.leg ?? 1));
    // たれ耳：耳の先を、外側の下へ向ける

    // 見ている方へ頭を向ける（カメラ＝飼い主の方）
    const toCam = Math.atan2(camera.position.x - b.pos.x, camera.position.z - b.pos.z);
    const off = Math.atan2(Math.sin(toCam - b.yaw), Math.cos(toCam - b.yaw));
    const want = LOOKING.includes(b.clip) && Math.abs(off) < 1.9 ? 1 : 0;
    const L = look.current;
    L.amount += (want - L.amount) * Math.min(1, dt * 3);
    const turn = THREE.MathUtils.clamp(off, -0.9, 0.9) * L.amount;
    rotateWorld(bones.neck, tmp.up, turn * 0.45, tmp);
    rotateWorld(bones.head, tmp.up, turn * 0.55, tmp);
    // 首をかしげる（頭の骨は前向きが +Y なので、Y まわりに回すと首をかしげる）
    const tiltLeft = b.fx.tilt - b.t;
    if (tiltLeft > 0 && bones.head) bones.head.rotateY(0.42 * Math.min(1, tiltLeft * 3, (1.6 - tiltLeft) * 4 + 0.2));
    // たれ耳（頭の向きが決まってから）
    hangEars(ears, bones.head, b.yaw, b.t, tmp);

    // 足を伸ばしたぶん、床にめり込まないよう持ち上げる
    model.updateMatrixWorld(true);
    const after = lowestPaw(bones, tmp.v);
    // 足が短い犬種は、そのぶん下げる
    const lift = (kind?.shape?.leg ?? 1) < 1 ? (before - after) / size : Math.max(0, before - after) / size;
    L.lift += (lift - L.lift) * Math.min(1, dt * 10);

    // ベッドの上ではクッションの厚みぶん高い
    const onBed = Math.max(0, 1 - Math.max(0, dist(b.pos, ROOM.bed) - 0.18) / 0.15);
    const floorY = 0.05 * onBed;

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

    // カメラは犬を追いかける（大きく見えるように近め。成長に合わせて引く）
    const k = Math.min(1, dt * 1.6);
    const cx = THREE.MathUtils.clamp(b.pos.x * 0.75, -1.2, 1.2);
    const cz = Math.min(2.7, b.pos.z + 0.8 + 0.75 * size);
    camera.position.lerp(tmp.v.set(cx, 0.42 + 0.32 * size, cz), k);
    L.target.lerp(new THREE.Vector3(b.pos.x, floorY + 0.15 * size, b.pos.z), k);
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
const FUR: FurOptions = { layers: 14, length: 0.011, density: 1.1 };
const emptyBones: Record<keyof Bones, true> = { earL: true, earR: true, head: true, neck: true, spine: true, chest: true, forearmL: true, forearmR: true, handL: true, handR: true, shinL: true, shinR: true, footL: true, footR: true };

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

/** 耳の骨を、外側の下へ向ける（droop が 1 でたれ耳）。動き（耳のぴくぴく）のあとに重ねる */
type FloppyEar = { mesh: THREE.Mesh; bone: THREE.Bone; side: number };

/** たれ耳を作る（頭の骨の子にする）。元の立ち耳は hangEars で小さくしまう */
function makeEars(bones: Bones, ears: NonNullable<DogModel["look"]>["ears"], ramp?: [string, string, string]): FloppyEar[] {
  const { earL, earR } = bones;
  if (!ears || !earL || !earR || !earL.parent || earL.parent !== earR.parent) return [];
  const d = earL.position.distanceTo(earR.position);
  const color = new THREE.Color(ramp ? ramp[1] : "#B9773F");
  // 顔の毛より少しだけ濃くして、耳の形が見えるように
  if (ramp) color.lerp(new THREE.Color(ramp[0]), ears.curly ? 0.12 : 0.2);
  bones.head?.updateMatrixWorld(true);
  const hx = bones.head ? bones.head.getWorldPosition(new THREE.Vector3()).x : 0;
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 1, metalness: 0 });
  return ([
    [earL, 1],
    [earR, -1],
  ] as const).map(([bone, fallback]) => {
    // 外側（犬の右が +X）。耳は外側へ少しずらして、頭にめり込まないようにする
    const side = Math.sign(bone.getWorldPosition(new THREE.Vector3()).x - hx) || fallback;
    const g = new THREE.SphereGeometry(1, 24, 16);
    g.translate(0, -1, 0);
    if (ears.curly) {
      // 巻き毛：表面を小さくでこぼこにする
      const p = g.attributes.position as THREE.BufferAttribute;
      const n = new THREE.Vector3();
      for (let i = 0; i < p.count; i++) {
        n.set(p.getX(i), p.getY(i) + 1, p.getZ(i));
        const k = 1 + 0.16 * Math.sin(n.x * 9.1 + n.y * 3.3) * Math.sin(n.y * 8.7 - n.z * 5.9) * Math.sin(n.z * 7.3 + n.x * 2.1);
        p.setXYZ(i, n.x * k, n.y * k - 1, n.z * k);
      }
      g.computeVertexNormals();
    }
    g.scale((ears.thick * d) / 2, (ears.length * d) / 2, (ears.width * d) / 2);
    g.translate((side * ears.thick * d) / 2, 0, 0);
    const mesh = new THREE.Mesh(g, mat);
    mesh.castShadow = true;
    mesh.raycast = () => {};
    mesh.position.copy(bone.position);
    bone.parent!.add(mesh);
    return { mesh, bone, side };
  });
}

/** たれ耳を、頭の向きにかかわらず下（少し外・少し前）に垂らす。歩くと少しゆれる */
function hangEars(list: FloppyEar[], head: THREE.Bone | undefined, yaw: number, time: number, t: { v: THREE.Vector3; q: THREE.Quaternion; q2: THREE.Quaternion }) {
  if (!list.length || !head) return;
  const yawQ = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
  for (const e of list) {
    e.bone.scale.setScalar(0.2);
    const side = e.side;
    const sway = Math.sin(time * 2.3 + side) * 0.05;
    const to = new THREE.Vector3(0.24 * side + sway, -1, 0.1).normalize();
    const want = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), to).premultiply(yawQ);
    e.mesh.parent!.getWorldQuaternion(t.q);
    e.mesh.quaternion.copy(t.q.invert().multiply(want));
  }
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
