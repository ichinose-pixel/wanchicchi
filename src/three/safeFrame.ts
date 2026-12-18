/**
 * useFrame の代わり。毎コマの処理で例外が出ても、アプリを落とさずに 3D の失敗として知らせる。
 *
 * useFrame の中の例外は React の描画の外（毎コマの呼び出し）で起きるので、ErrorBoundary（Safe3D）では捕まらない。
 * 開発版では赤い画面で済むが、リリース版（TestFlight・ストア版）ではアプリが落ちる。
 * ここで捕まえて DogWorld の onError に渡し、ホームは「もう一度よびだす」の画面に切り替える（理由も小さく出る）。
 */
import { useFrame, type RootState } from "@react-three/fiber";

type Handler = (e: unknown) => void;
let handler: Handler | null = null;
let reported = false;

/** DogWorld が描いている間の、失敗の知らせ先 */
export function setFrameErrorHandler(h: Handler | null) {
  handler = h;
  reported = false;
}

export function useSafeFrame(fn: (state: RootState, delta: number) => void, priority?: number) {
  useFrame((state, delta) => {
    if (reported) return;
    try {
      fn(state, delta);
    } catch (e) {
      reported = true;
      console.warn("3D frame failed", e);
      handler?.(e);
    }
  }, priority);
}

/**
 * 毎コマの描画（gl.render）そのものを囲む。
 *
 * three.js の描画（シェーダーの作成・テクスチャの転送）や expo-gl の endFrameEXP で例外が出ると、
 * それも React の外（requestAnimationFrame）なので、リリース版ではアプリが落ちる。
 * ここで捕まえて onError に渡し、以後の描画はやめる（ホームは「もう一度よびだす」の画面になる）。
 */
export function guardRender(gl: { render: (...args: never[]) => void }) {
  const render = gl.render.bind(gl) as (...args: unknown[]) => void;
  let failed = false;
  (gl as { render: (...args: unknown[]) => void }).render = (...args: unknown[]) => {
    if (failed) return;
    try {
      render(...args);
    } catch (e) {
      failed = true;
      console.warn("3D render failed", e);
      if (!reported) {
        reported = true;
        handler?.(e);
      }
    }
  };
}
