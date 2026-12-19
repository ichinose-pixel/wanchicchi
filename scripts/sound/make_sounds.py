"""わんちっちの BGM と効果音を、プログラムで一から作る（素材の取り込みなし・自作）。

使い方:  python3 scripts/sound/make_sounds.py   （numpy と ffmpeg が必要）
出力:    assets/sounds/*.m4a（AAC）

音はすべてこのスクリプトが計算で作ったもので、外部の音源・サンプル・曲を使っていない。
権利はこのリポジトリの持ち主にあり、App Store のアプリで使ってよい（assets/sounds/README.md）。
同じ乱数の種から作るので、何度実行しても同じ音になる。
"""
import os
import subprocess
import tempfile
import wave

import numpy as np

SR = 44100
OUT = os.path.join(os.path.dirname(__file__), "..", "..", "assets", "sounds")
rng = np.random.default_rng(20261219)

NOTE = {"C": 0, "D": 2, "E": 4, "F": 5, "G": 7, "A": 9, "B": 11}


def hz(name):
    """'E5' や 'F#4' を周波数に"""
    n = NOTE[name[0]]
    rest = name[1:]
    if rest.startswith("#"):
        n += 1
        rest = rest[1:]
    elif rest.startswith("b"):
        n -= 1
        rest = rest[1:]
    midi = 12 * (int(rest) + 1) + n
    return 440.0 * 2 ** ((midi - 69) / 12)


def t_axis(sec):
    return np.arange(int(sec * SR)) / SR


def env(n, attack, decay_tau):
    """立ち上がり attack 秒、そのあと時定数 decay_tau 秒で減衰"""
    t = np.arange(n) / SR
    a = np.clip(t / max(attack, 1e-4), 0, 1)
    return a * np.exp(-np.maximum(t - attack, 0) / decay_tau)


def music_box(f, sec=2.6, vel=1.0):
    """オルゴールの音：基音と少しずれた倍音が、それぞれの速さで減衰する"""
    t = t_axis(sec)
    tone = np.zeros_like(t)
    for k, amp, tau in ((1, 1.0, 0.9), (2.0, 0.35, 0.45), (3.01, 0.18, 0.25), (4.2, 0.10, 0.12), (5.4, 0.05, 0.08)):
        tone += amp * np.sin(2 * np.pi * f * k * t) * np.exp(-t / tau)
    return vel * tone * env(len(t), 0.004, 10.0)


def pluck(f, sec=1.2, vel=1.0):
    """やわらかい低音（つま弾き）"""
    t = t_axis(sec)
    tone = np.sin(2 * np.pi * f * t) + 0.3 * np.sin(2 * np.pi * 2 * f * t) * np.exp(-t / 0.15)
    return vel * tone * env(len(t), 0.01, 0.45)


def pad(freqs, sec, vel=1.0):
    """和音をうすく伸ばす（ゆっくり立ち上がり、ゆっくり消える）"""
    t = t_axis(sec)
    tone = np.zeros_like(t)
    for f in freqs:
        for det in (-0.6, 0.6):  # ほんの少しずらして重ね、やわらかく
            ph = 2 * np.pi * (f + det) * t
            tone += np.sin(ph) + 0.12 * np.sin(2 * ph)
    fade = np.minimum(1, np.minimum(t / 0.35, (sec - t) / 0.5).clip(0))
    return vel * tone / (2 * len(freqs)) * fade


def lowpass(x, cutoff):
    a = np.exp(-2 * np.pi * cutoff / SR)
    y = np.empty_like(x)
    acc = 0.0
    for i, v in enumerate(x):
        acc = (1 - a) * v + a * acc
        y[i] = acc
    return y


def place(buf, sound, at, wrap=True):
    """buf の at 秒目から sound を足す。wrap なら最後からはみ出した分を頭に回す（ループの継ぎ目を消す）"""
    i = int(at * SR)
    n = len(sound)
    end = i + n
    if end <= len(buf):
        buf[i:end] += sound
    else:
        k = len(buf) - i
        buf[i:] += sound[:k]
        if wrap:
            buf[: n - k] += sound[k:]


def normalize(x, peak=0.8):
    m = np.max(np.abs(x)) or 1
    return x / m * peak


def write(name, x, bitrate="96k"):
    os.makedirs(OUT, exist_ok=True)
    pcm = (np.clip(x, -1, 1) * 32767).astype("<i2")
    with tempfile.TemporaryDirectory() as d:
        wav = os.path.join(d, "a.wav")
        with wave.open(wav, "wb") as w:
            w.setnchannels(1)
            w.setsampwidth(2)
            w.setframerate(SR)
            w.writeframes(pcm.tobytes())
        out = os.path.join(OUT, name + ".m4a")
        subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", wav, "-c:a", "aac", "-b:a", bitrate, "-map_metadata", "-1", "-fflags", "+bitexact", out], check=True)
    print(name, f"{len(x) / SR:.2f}s")


# ---------------------------------------------------------------- BGM（おへや）
# 80 BPM・4/4・16小節のループ。メロディーは自作
BPM = 80
BEAT = 60 / BPM
CHORDS = {
    "C": ["C3", "E3", "G3"], "Am": ["A2", "C3", "E3"], "F": ["F2", "A2", "C3"], "G": ["G2", "B2", "D3"], "Em": ["E2", "G2", "B2"],
}
PROG = ["C", "Am", "F", "G", "C", "Am", "F", "G", "F", "G", "Em", "Am", "F", "G", "C", "C"]
MELODY = [
    [("E5", 1), ("G5", 1), ("C6", 2)],
    [("B5", 1), ("A5", 1), ("E5", 2)],
    [("F5", 1), ("A5", 1), ("C6", 1), ("A5", 1)],
    [("G5", 3), (None, 1)],
    [("E5", 0.5), ("D5", 0.5), ("C5", 1), ("E5", 1), ("G5", 1)],
    [("A5", 1), ("G5", 1), ("E5", 2)],
    [("F5", 1), ("E5", 1), ("D5", 1), ("F5", 1)],
    [("D5", 2), ("B4", 2)],
    [("A5", 1), ("C6", 1), ("A5", 1), ("F5", 1)],
    [("G5", 1), ("B5", 1), ("D6", 2)],
    [("E6", 1), ("D6", 1), ("B5", 1), ("G5", 1)],
    [("A5", 3), (None, 1)],
    [("F5", 1), ("A5", 1), ("C6", 1), ("A5", 1)],
    [("B5", 1), ("D6", 1), ("G5", 2)],
    [("C6", 1), ("G5", 1), ("E5", 1), ("G5", 1)],
    [("C6", 3), (None, 1)],
]


def bgm_room():
    bar = 4 * BEAT
    total = bar * len(PROG)
    buf = np.zeros(int(total * SR))
    for i, (ch, mel) in enumerate(zip(PROG, MELODY)):
        t0 = i * bar
        place(buf, pad([hz(n) for n in CHORDS[ch]], bar + 0.4, 0.22), t0)
        root = hz(CHORDS[ch][0]) / 2 if hz(CHORDS[ch][0]) > 90 else hz(CHORDS[ch][0])
        place(buf, pluck(root, 1.4, 0.35), t0)
        place(buf, pluck(root * 1.5, 1.2, 0.22), t0 + 2 * BEAT)
        t = t0
        for note, beats in mel:
            if note:
                # 少しだけ強弱と時間をゆらして、機械っぽさを減らす
                vel = 0.55 + 0.1 * rng.random()
                place(buf, music_box(hz(note), 2.6, vel), t + 0.006 * rng.standard_normal())
            t += beats * BEAT
        # 合いの手：2拍目と4拍目の裏に、和音の音を1オクターブ上で小さく
        for b in (1.5, 3.5):
            n = CHORDS[ch][int(rng.integers(0, 3))]
            place(buf, music_box(hz(n) * 4, 1.6, 0.12), t0 + b * BEAT)
    return normalize(buf, 0.55)


# ---------------------------------------------------------------- 効果音
def sfx_pet():
    """なでる：ぽわん（短く上がる音と、きらっとした粒）"""
    t = t_axis(0.35)
    f = 660 * (1 + 0.5 * (1 - np.exp(-t / 0.05)))
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * env(len(t), 0.005, 0.09)
    sp = np.zeros_like(t)
    place(sp, music_box(hz("E7"), 0.3, 0.25), 0.05, wrap=False)
    return normalize(x + sp, 0.7)


def sfx_chime():
    """お世話ができた：ふたつの鈴"""
    buf = np.zeros(int(1.2 * SR))
    place(buf, music_box(hz("E6"), 1.0, 0.8), 0.0, wrap=False)
    place(buf, music_box(hz("A6"), 1.0, 0.8), 0.11, wrap=False)
    return normalize(buf, 0.7)


def sfx_crunch():
    """おやつ：こりこり（短い雑音を3回）"""
    buf = np.zeros(int(0.55 * SR))
    for i, at in enumerate((0.0, 0.16, 0.33)):
        n = int(0.06 * SR)
        noise = rng.standard_normal(n) * env(n, 0.002, 0.018)
        noise = lowpass(noise, 2500 + 600 * i) - lowpass(noise, 500)
        place(buf, noise, at, wrap=False)
    return normalize(buf, 0.6)


def sfx_bubbles():
    """おふろ：ぷくぷく（上がる短い音をいくつか）"""
    buf = np.zeros(int(0.9 * SR))
    for _ in range(7):
        sec = 0.06 + 0.04 * rng.random()
        t = t_axis(sec)
        f0 = 500 + 700 * rng.random()
        f = f0 * (1 + 1.6 * t / sec)
        b = np.sin(2 * np.pi * np.cumsum(f) / SR) * env(len(t), 0.003, sec / 3)
        place(buf, b * (0.5 + 0.5 * rng.random()), 0.75 * rng.random(), wrap=False)
    return normalize(buf, 0.6)


def sfx_fanfare():
    """成長・お祝い：上がっていく鈴の分散和音"""
    buf = np.zeros(int(2.2 * SR))
    for i, n in enumerate(("C6", "E6", "G6", "C7")):
        place(buf, music_box(hz(n), 1.6, 0.75), i * 0.12, wrap=False)
    place(buf, pad([hz("C4"), hz("E4"), hz("G4")], 1.8, 0.5), 0.36, wrap=False)
    return normalize(buf, 0.75)


def sfx_tap():
    """ボタン：小さな「こつ」"""
    t = t_axis(0.06)
    x = np.sin(2 * np.pi * 1800 * t) * env(len(t), 0.001, 0.012)
    return normalize(x, 0.45)


def sfx_whoosh():
    """ボールを投げる：ひゅっ"""
    n = int(0.4 * SR)
    t = np.arange(n) / SR
    noise = rng.standard_normal(n)
    hi = lowpass(noise, 3000) - lowpass(noise, 700)
    shape = np.sin(np.pi * np.clip(t / 0.4, 0, 1)) ** 2
    return normalize(hi * shape, 0.5)


def sfx_oops():
    """うまくいかなかった：やさしく下がるふたつの音"""
    buf = np.zeros(int(0.9 * SR))
    place(buf, music_box(hz("A5"), 0.7, 0.6), 0.0, wrap=False)
    place(buf, music_box(hz("E5"), 0.8, 0.6), 0.16, wrap=False)
    return normalize(buf, 0.55)


if __name__ == "__main__":
    write("bgm_room", bgm_room(), "96k")
    for name, fn in (("pet", sfx_pet), ("chime", sfx_chime), ("crunch", sfx_crunch), ("bubbles", sfx_bubbles), ("fanfare", sfx_fanfare), ("tap", sfx_tap), ("whoosh", sfx_whoosh), ("oops", sfx_oops)):
        write(name, fn(), "64k")
