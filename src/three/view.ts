/**
 * カメラの見え方（ズームと見おろす角度）。既定値（zoom 1・tilt 0）は、これまでのカメラと同じ位置。
 * 犬を追いかけるカメラ（DogWorld の World）が毎コマ使う。
 */
export type View = {
  /** 1 が既定。小さいほど近く（0.65〜2.6） */
  zoom: number;
  /** 0 が既定（低めの目線）。1 でほぼ真上から見おろす */
  tilt: number;
};

export const DEFAULT_VIEW: View = { zoom: 1, tilt: 0 };
export const ZOOM_MIN = 0.65;
export const ZOOM_MAX = 2.6;
/** tilt 1 のときの見おろす角度（ラジアン、水平から） */
const TILT_MAX = 1.2;
/** 部屋の手前の壁の位置。カメラはこれより手前に出ない */
export const CAMERA_Z_MAX = 2.7;
/** カメラの高さの上限（天井のあたり） */
export const CAMERA_Y_MAX = 2.6;

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

export function normalizeView(v: Partial<View> | null | undefined): View {
  const zoom = typeof v?.zoom === "number" && Number.isFinite(v.zoom) ? clamp(v.zoom, ZOOM_MIN, ZOOM_MAX) : 1;
  const tilt = typeof v?.tilt === "number" && Number.isFinite(v.tilt) ? clamp(v.tilt, 0, 1) : 0;
  return { zoom, tilt };
}

/** ＋−ボタンでの一歩 */
export const zoomStep = (v: View, dir: 1 | -1): View => normalizeView({ ...v, zoom: v.zoom * (dir > 0 ? 1 / 1.18 : 1.18) });
export const tiltStep = (v: View, dir: 1 | -1): View => normalizeView({ ...v, tilt: Math.round((v.tilt + dir * 0.25) * 4) / 4 });

/**
 * 犬の位置と大きさから、カメラの位置と見る先を決める。
 * zoom 1・tilt 0 では、これまでの式（高さ 0.42 + 0.32×大きさ、犬の 0.8 + 0.75×大きさ 手前）と同じになる。
 */
export function cameraFor(dog: { x: number; z: number }, size: number, floorY: number, view: View) {
  const target = { x: dog.x, y: floorY + 0.15 * size, z: dog.z };
  const baseY = 0.42 + 0.32 * size;
  const dy0 = baseY - target.y;
  const dz0 = 0.8 + 0.75 * size;
  const e0 = Math.atan2(dy0, dz0);
  const d = Math.hypot(dy0, dz0) * view.zoom;
  const e = e0 + view.tilt * (TILT_MAX - e0);
  let hz = Math.cos(e) * d;
  let hy = Math.sin(e) * d;
  // 引いていって手前の壁に当たったら、そのぶん上へ逃がして、同じだけ離れる（もっと引きで見られるように）
  const room = CAMERA_Z_MAX - dog.z;
  // 既定（zoom 1）以下はこれまでどおり（壁で止まるだけ）。引くほど上へ逃がす量を増やす
  if (hz > room) {
    hz = Math.max(0, room);
    const lift = Math.max(0, Math.sqrt(Math.max(0, d * d - hz * hz)) - hy);
    hy = Math.min(Math.max(hy, CAMERA_Y_MAX - target.y), hy + lift * clamp((view.zoom - 1) / 0.3, 0, 1));
  }
  const position = {
    x: clamp(dog.x * 0.75, -1.2, 1.2),
    y: target.y + hy,
    z: dog.z + hz,
  };
  return { position, target };
}
