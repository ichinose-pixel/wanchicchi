/**
 * 写真から専用の3Dモデルを作る仕事（受付・順番・工程・後片付け）。
 *
 * 工程：check（犬が写っているか・特徴の読み取り）→ image（全身の子犬の絵）→ model（立体化）→ rig（骨と動き）→ done
 * 写真とモデルは DATA_DIR/jobs/<受付番号>/ に置き、立体化が終わったら写真を消す。仕事ごと RETENTION_HOURS で消す。
 * 料金のかかる方式を使うときに備えて、1日の受付数（全体・IP ごと）と同時に動かす数に上限を置く。
 */
import { randomBytes } from "node:crypto";
import { mkdir, readdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { analyze, type MediaType } from "./analyze.js";
import { HttpError } from "./http.js";
import { modelProvider } from "./providers/model.js";
import { rigProvider } from "./providers/rig.js";

export type Status = "queued" | "working" | "done" | "failed";
export type Step = "queued" | "check" | "image" | "model" | "rig" | null;
export type Job = { id: string; base: string; status: Status; step: Step; error: string | null; createdAt: number; updatedAt: number; progress: number };

const DATA_DIR = process.env.DATA_DIR ?? path.resolve("data");
const RETENTION_MS = Number(process.env.RETENTION_HOURS ?? 72) * 3_600_000;
const MAX_ACTIVE = Number(process.env.MAX_ACTIVE_JOBS ?? 2);
const DAILY_LIMIT = Number(process.env.DAILY_LIMIT ?? 20);
const DAILY_PER_IP = Number(process.env.DAILY_PER_IP ?? 3);
const BASES = ["shiba", "poodle", "dachshund"];

const jobs = new Map<string, Job>();
const queue: string[] = [];
let active = 0;
const day = { key: "", total: 0, byIp: new Map<string, number>() };

const dirOf = (id: string) => path.join(DATA_DIR, "jobs", id);
export const isJobId = (id: string) => /^[a-f0-9]{32}$/.test(id);

async function save(job: Job) {
  job.updatedAt = Date.now();
  await writeFile(path.join(dirOf(job.id), "job.json"), JSON.stringify(job));
}

function countToday(ip: string) {
  const key = new Date().toISOString().slice(0, 10);
  if (day.key !== key) Object.assign(day, { key, total: 0, byIp: new Map() });
  if (day.total >= DAILY_LIMIT) throw new HttpError(429, "きょうの受付は終わりました。あしたまたお試しください");
  const n = day.byIp.get(ip) ?? 0;
  if (n >= DAILY_PER_IP) throw new HttpError(429, "きょう作れる数をこえました。あしたまたお試しください");
  day.total++;
  day.byIp.set(ip, n + 1);
}

export async function createJob(input: { imageBase64: string; mediaType: MediaType; base: string; ip: string }): Promise<Job> {
  if (process.env.GENERATE_ENABLED === "0") throw new HttpError(503, "いまは3Dモデルの作成を休止しています");
  countToday(input.ip);
  const id = randomBytes(16).toString("hex");
  const now = Date.now();
  const job: Job = { id, base: BASES.includes(input.base) ? input.base : "shiba", status: "queued", step: "queued", error: null, createdAt: now, updatedAt: now, progress: 0 };
  await mkdir(dirOf(id), { recursive: true });
  await writeFile(path.join(dirOf(id), "photo"), Buffer.from(input.imageBase64, "base64"));
  await writeFile(path.join(dirOf(id), "meta.json"), JSON.stringify({ mediaType: input.mediaType }));
  await save(job);
  jobs.set(id, job);
  queue.push(id);
  pump();
  return job;
}

export async function getJob(id: string): Promise<Job | null> {
  if (!isJobId(id)) return null;
  const mem = jobs.get(id);
  if (mem) return mem;
  try {
    return JSON.parse(await readFile(path.join(dirOf(id), "job.json"), "utf8")) as Job;
  } catch {
    return null;
  }
}

export async function jobModel(id: string): Promise<Buffer | null> {
  const job = await getJob(id);
  if (!job || job.status !== "done") return null;
  return readFile(path.join(dirOf(id), "model.glb")).catch(() => null);
}

function pump() {
  while (active < MAX_ACTIVE && queue.length) {
    const id = queue.shift()!;
    const job = jobs.get(id);
    if (!job) continue;
    active++;
    run(job)
      .catch(() => {})
      .finally(() => {
        active--;
        pump();
      });
  }
}

/** 利用者に見せてよい失敗の文（中の事情や秘密をそのまま出さない） */
function userError(e: unknown): string {
  if (e instanceof HttpError) return e.message;
  return "3Dモデルを作れませんでした。別の写真でお試しください";
}

async function run(job: Job) {
  const dir = dirOf(job.id);
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 20 * 60_000);
  const step = async (s: Step) => {
    Object.assign(job, { status: "working", step: s, progress: 0 });
    await save(job);
  };
  try {
    const photo = await readFile(path.join(dir, "photo"));
    const { mediaType } = JSON.parse(await readFile(path.join(dir, "meta.json"), "utf8")) as { mediaType: MediaType };

    await step("check");
    const traits = await analyze(photo.toString("base64"), mediaType);
    if (!traits.isDog) throw new HttpError(422, "犬が写っている写真をえらんでください");

    // 全身の子犬の絵：いまは写真をそのまま使う（絵を作る方式を足すときはここ。docs/generation-plan.md）
    await step("image");
    const image = photo;

    await step("model");
    const model = modelProvider();
    const raw = await model.run({ photo: image, mediaType, base: job.base, signal: ctl.signal, onProgress: (p) => (job.progress = p) });
    // 立体化が終わったら、元の写真はもう使わないので消す
    await rm(path.join(dir, "photo"), { force: true });

    await step("rig");
    const rigged = await rigProvider().run({ model: raw, base: job.base, signal: ctl.signal });
    await writeFile(path.join(dir, "model.glb"), rigged);

    Object.assign(job, { status: "done", step: null, progress: 1 });
    await save(job);
  } catch (e) {
    console.error(`job ${job.id.slice(0, 6)} failed at ${job.step}:`, e instanceof Error ? e.message : e);
    Object.assign(job, { status: "failed", error: userError(e) });
    await rm(path.join(dir, "photo"), { force: true });
    await save(job).catch(() => {});
  } finally {
    clearTimeout(timer);
  }
}

/**
 * 古い仕事（写真・モデル）を消す。起動時と1時間ごと。
 * 起動時（recover）は、前に止まったときに途中だった仕事を失敗にして、写真を消す（順番待ちは引き継がない）。
 */
export async function sweep(now = Date.now(), recover = false) {
  const root = path.join(DATA_DIR, "jobs");
  const ids = await readdir(root).catch(() => [] as string[]);
  for (const id of ids) {
    if (recover && !jobs.has(id)) {
      const job = await getJob(id);
      if (job && (job.status === "queued" || job.status === "working")) {
        Object.assign(job, { status: "failed", error: "サーバーが再起動したため、作り直してください" });
        await rm(path.join(dirOf(id), "photo"), { force: true });
        await save(job).catch(() => {});
      }
    }
    const st = await stat(path.join(root, id)).catch(() => null);
    if (st && now - st.mtimeMs > RETENTION_MS) {
      await rm(path.join(root, id), { recursive: true, force: true });
      jobs.delete(id);
    }
  }
}

export const providers = () => ({ model: modelProvider().name, rig: rigProvider().name });
