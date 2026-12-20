import * as THREE from "three";

/** おやつの見た目の種類。ショップのおやつの id から決める（なければ、いつものほねのクッキー） */
export type TreatKind = "biscuit" | "jerky" | "imo" | "milk" | "cake";

export function treatKindOf(snack?: string | null): TreatKind {
  if (snack === "snack-jerky") return "jerky";
  if (snack === "snack-imo") return "imo";
  if (snack === "snack-milk") return "milk";
  if (snack === "snack-cake") return "cake";
  return "biscuit";
}

/**
 * 床に置いたおやつ（犬の口もとの前）。実物より少し大きめにして、カメラから見てわかるようにする。
 * 大きさ 1 で全長 7cm ほど。食べると World が縮めて消す。
 */
export function Treat({ kind, ref }: { kind: TreatKind; ref: React.Ref<THREE.Group> }) {
  return (
    <group ref={ref} visible={false}>
      {kind === "biscuit" ? <Biscuit /> : null}
      {kind === "jerky" ? <Jerky /> : null}
      {kind === "imo" ? <Imo /> : null}
      {kind === "milk" ? <Milk /> : null}
      {kind === "cake" ? <Cake /> : null}
    </group>
  );
}

/** ほねの形のクッキー */
function Biscuit() {
  const c = "#D9A15B";
  return (
    <group position={[0, 0.012, 0]} rotation={[0, 0.4, 0]}>
      <mesh castShadow scale={[0.042, 0.011, 0.013]}>
        <capsuleGeometry args={[1, 1.2, 6, 12]} />
        <meshStandardMaterial color={c} roughness={0.85} />
      </mesh>
      {[-1, 1].map((sx) =>
        [-1, 1].map((sz) => (
          <mesh key={`${sx}${sz}`} castShadow position={[sx * 0.036, 0, sz * 0.011]} scale={[0.014, 0.012, 0.014]}>
            <sphereGeometry args={[1, 14, 10]} />
            <meshStandardMaterial color={c} roughness={0.85} />
          </mesh>
        )),
      )}
    </group>
  );
}

/** ささみジャーキー（細長い2本） */
function Jerky() {
  return (
    <group position={[0, 0.008, 0]}>
      {[
        [-0.012, 0.35, "#B4693C"],
        [0.012, -0.25, "#C9784A"],
      ].map(([x, r, color]) => (
        <group key={String(x)} position={[x as number, 0, 0]} rotation={[0, r as number, 0]}>
          <mesh castShadow scale={[0.012, 0.007, 0.045]}>
            <boxGeometry args={[1, 1, 1]} />
            <meshStandardMaterial color={color as string} roughness={0.7} />
          </mesh>
          {/* 白い筋（ささみ） */}
          <mesh position={[0, 0.0037, 0]} scale={[0.004, 0.0008, 0.04]}>
            <boxGeometry args={[1, 1, 1]} />
            <meshStandardMaterial color="#F3D2A8" roughness={0.8} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/** ほしいも（平たい黄金色の2切れ） */
function Imo() {
  return (
    <group position={[0, 0.006, 0]}>
      {[
        [-0.014, 0.2],
        [0.016, -0.4],
      ].map(([x, r]) => (
        <mesh key={x} castShadow position={[x, 0, 0]} rotation={[0, r, 0]} scale={[0.016, 0.006, 0.04]}>
          <sphereGeometry args={[1, 16, 8]} />
          <meshStandardMaterial color="#E8A23A" roughness={0.45} />
        </mesh>
      ))}
    </group>
  );
}

/** やぎミルク（小さなお皿にミルク） */
function Milk() {
  return (
    <group>
      <mesh castShadow receiveShadow position={[0, 0.012, 0]}>
        <cylinderGeometry args={[0.045, 0.036, 0.024, 28]} />
        <meshStandardMaterial color="#8FB8DE" roughness={0.4} />
      </mesh>
      <mesh position={[0, 0.0245, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.04, 28]} />
        <meshStandardMaterial color="#F7F5EE" roughness={0.25} />
      </mesh>
    </group>
  );
}

/** わんこケーキ（白いケーキにいちご） */
function Cake() {
  return (
    <group>
      <mesh castShadow position={[0, 0.022, 0]}>
        <cylinderGeometry args={[0.034, 0.036, 0.044, 28]} />
        <meshStandardMaterial color="#FFF4EC" roughness={0.6} />
      </mesh>
      <mesh position={[0, 0.0445, 0]}>
        <torusGeometry args={[0.028, 0.006, 8, 24]} />
        <meshStandardMaterial color="#FFFFFF" roughness={0.5} />
      </mesh>
      <mesh castShadow position={[0, 0.054, 0]} scale={[1, 1.15, 1]}>
        <sphereGeometry args={[0.011, 14, 10]} />
        <meshStandardMaterial color="#E8574A" roughness={0.35} />
      </mesh>
    </group>
  );
}
