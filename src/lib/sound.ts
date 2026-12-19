/**
 * BGM と効果音（assets/sounds。scripts/sound/make_sounds.py で作った自作の音）。
 *
 * - 消音スイッチ（マナーモード）では鳴らさず、ほかのアプリの音楽とは混ぜて鳴らす（iOS の Ambient と同じふるまい）。
 * - 設定の「音楽」「効果音」で、それぞれ止められる。
 * - 音が鳴らせなくても（読み込み失敗など）、遊びは止めない。例外はここで飲み込む。
 */
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from "expo-audio";

export type SfxId = "pet" | "chime" | "crunch" | "bubbles" | "fanfare" | "tap" | "whoosh" | "oops";

const SFX: Record<SfxId, number> = {
  pet: require("../../assets/sounds/pet.m4a"),
  chime: require("../../assets/sounds/chime.m4a"),
  crunch: require("../../assets/sounds/crunch.m4a"),
  bubbles: require("../../assets/sounds/bubbles.m4a"),
  fanfare: require("../../assets/sounds/fanfare.m4a"),
  tap: require("../../assets/sounds/tap.m4a"),
  whoosh: require("../../assets/sounds/whoosh.m4a"),
  oops: require("../../assets/sounds/oops.m4a"),
};
const SFX_VOLUME: Partial<Record<SfxId, number>> = { tap: 0.5, crunch: 0.9, whoosh: 0.7 };
const BGM = require("../../assets/sounds/bgm_room.m4a");
const BGM_VOLUME = 0.32;

let modeSet = false;
async function ensureMode() {
  if (modeSet) return;
  modeSet = true;
  try {
    await setAudioModeAsync({ playsInSilentMode: false, interruptionMode: "mixWithOthers", shouldPlayInBackground: false, allowsRecording: false });
  } catch (e) {
    console.warn("audio mode failed", e);
  }
}

let soundOn = true;
const players = new Map<SfxId, AudioPlayer>();

/** 設定の「効果音」 */
export function setSoundEnabled(on: boolean) {
  soundOn = on;
}

/** 効果音を鳴らす（同じ音は頭から鳴らし直す） */
export function sfx(id: SfxId) {
  if (!soundOn) return;
  try {
    void ensureMode();
    let p = players.get(id);
    if (!p) {
      p = createAudioPlayer(SFX[id]);
      p.volume = SFX_VOLUME[id] ?? 1;
      players.set(id, p);
    }
    const player = p;
    player
      .seekTo(0)
      .catch(() => {})
      .finally(() => {
        try {
          player.play();
        } catch {
          // 鳴らせなくても続ける
        }
      });
  } catch (e) {
    console.warn("sfx failed", id, e);
  }
}

let bgm: AudioPlayer | null = null;

/** BGM を流す / 止める（ループ）。ホームが見えていて、設定の「音楽」がオンのときだけ流す */
export function setMusicPlaying(on: boolean) {
  try {
    if (on) {
      void ensureMode();
      if (!bgm) {
        bgm = createAudioPlayer(BGM);
        bgm.loop = true;
        bgm.volume = BGM_VOLUME;
      }
      if (!bgm.playing) bgm.play();
    } else if (bgm?.playing) {
      bgm.pause();
    }
  } catch (e) {
    console.warn("bgm failed", e);
  }
}
