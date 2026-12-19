/**
 * 骨と動きを付ける方式。RIG_PROVIDER で選ぶ。
 * - mock（既定）：受け取ったモデルをそのまま返す（試験用のモデルは、もとから骨と動きが付いている）
 * - blender：scripts/dog3d/fit_bones.py で骨の位置を測り、rig.py で骨と動きを付ける（Python の bpy が必要。server/Dockerfile）
 */
import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

const run = promisify(execFile);
const here = path.dirname(fileURLToPath(import.meta.url));
const SCRIPTS = process.env.DOG3D_SCRIPTS ?? path.resolve(here, "../../../scripts/dog3d");
const PY = process.env.PYTHON ?? "python3";

/** 犬種ごとの全長と、耳の骨・長い胴の有無（scripts/dog3d/<犬種>.json と同じ考え方） */
const SHAPE: Record<string, { length: number; extra: string[] }> = {
  shiba: { length: 0.42, extra: ["ears"] },
  poodle: { length: 0.32, extra: [] },
  dachshund: { length: 0.38, extra: ["long"] },
};

export type Rig = (input: { model: Buffer; base: string; signal: AbortSignal }) => Promise<Buffer>;

export const mockRig: Rig = async ({ model }) => model;

export const blenderRig: Rig = async ({ model, base, signal }) => {
  const dir = await mkdtemp(path.join(tmpdir(), "rig-"));
  try {
    const src = path.join(dir, "in.glb");
    const cfg = path.join(dir, "cfg.json");
    const out = path.join(dir, "out.glb");
    await writeFile(src, model);
    const shape = SHAPE[base] ?? SHAPE.shiba;
    const opt = { signal, timeout: 10 * 60_000, maxBuffer: 16 * 1024 * 1024 };
    await run(PY, ["-I", path.join(SCRIPTS, "fit_bones.py"), "--", src, cfg, String(shape.length), "baby", ...shape.extra], opt);
    await run(PY, ["-I", path.join(SCRIPTS, "rig.py"), "--", src, out, cfg], opt);
    return await readFile(out);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
};

export function rigProvider(): { name: string; run: Rig } {
  return process.env.RIG_PROVIDER === "blender" ? { name: "blender", run: blenderRig } : { name: "mock", run: mockRig };
}
