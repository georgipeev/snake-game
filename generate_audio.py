"""Procedural WAV audio generator for Snake Quest 2.5D.

Generates loopable background music tracks and crisp game sound effects
using only the Python standard library (wave, math, struct, random).
"""

import math
import os
import random
import struct
import wave

SAMPLE_RATE = 22050
OUT_DIR = os.path.join(os.path.dirname(__file__), "static", "assets", "audio")


def write_wav(filename: str, samples: list[float], sample_rate: int = SAMPLE_RATE) -> None:
    os.makedirs(OUT_DIR, exist_ok=True)
    path = os.path.join(OUT_DIR, filename)
    # Soft clip / normalize to prevent harsh clipping
    peak = max((abs(s) for s in samples), default=1.0)
    scale = 0.90 / peak if peak > 0.90 else 1.0
    frames = bytearray()
    for s in samples:
        val = max(-1.0, min(1.0, s * scale))
        frames.extend(struct.pack("<h", int(val * 32767)))
    with wave.open(path, "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sample_rate)
        wf.writeframes(bytes(frames))


def midi_to_freq(midi: float) -> float:
    return 440.0 * (2.0 ** ((midi - 69.0) / 12.0))


def osc_sine(phase: float) -> float:
    return math.sin(2.0 * math.pi * phase)


def osc_tri(phase: float) -> float:
    p = phase % 1.0
    return 4.0 * abs(p - 0.5) - 1.0


def osc_square(phase: float, duty: float = 0.5) -> float:
    return 1.0 if (phase % 1.0) < duty else -1.0


def osc_saw(phase: float) -> float:
    return 2.0 * (phase % 1.0) - 1.0


def adsr(t: float, dur: float, a: float = 0.01, d: float = 0.08, s: float = 0.6, r: float = 0.08) -> float:
    if t < 0 or t >= dur:
        return 0.0
    if t < a:
        return t / max(a, 1e-5)
    if t < a + d:
        return 1.0 - (1.0 - s) * ((t - a) / max(d, 1e-5))
    if t > dur - r:
        return s * max(0.0, (dur - t) / max(r, 1e-5))
    return s


def render_note(buf: list[float], start_s: float, dur_s: float, freq: float, wave_fn, vol: float = 0.2,
                a: float = 0.01, d: float = 0.08, s: float = 0.5, r: float = 0.06) -> None:
    i0 = int(start_s * SAMPLE_RATE)
    n = int(dur_s * SAMPLE_RATE)
    phase = 0.0
    inc = freq / SAMPLE_RATE
    for k in range(n):
        idx = i0 + k
        if 0 <= idx < len(buf):
            t = k / SAMPLE_RATE
            env = adsr(t, dur_s, a, d, s, r)
            buf[idx] += wave_fn(phase) * env * vol
        phase += inc


def add_drum_kick(buf: list[float], start_s: float, vol: float = 0.35) -> None:
    i0 = int(start_s * SAMPLE_RATE)
    dur = 0.16
    n = int(dur * SAMPLE_RATE)
    phase = 0.0
    for k in range(n):
        idx = i0 + k
        if 0 <= idx < len(buf):
            t = k / SAMPLE_RATE
            freq = 140.0 * math.exp(-t * 22.0) + 42.0
            env = math.exp(-t * 18.0)
            buf[idx] += math.sin(2.0 * math.pi * phase) * env * vol
            phase += freq / SAMPLE_RATE


def add_drum_hat(buf: list[float], start_s: float, vol: float = 0.12, open_hat: bool = False) -> None:
    rng = random.Random(int(start_s * 1000))
    i0 = int(start_s * SAMPLE_RATE)
    dur = 0.14 if open_hat else 0.05
    decay = 22.0 if open_hat else 65.0
    n = int(dur * SAMPLE_RATE)
    prev = 0.0
    for k in range(n):
        idx = i0 + k
        if 0 <= idx < len(buf):
            t = k / SAMPLE_RATE
            noise = rng.uniform(-1.0, 1.0)
            hp = noise - prev * 0.85
            prev = noise
            buf[idx] += hp * math.exp(-t * decay) * vol


def add_drum_snare(buf: list[float], start_s: float, vol: float = 0.22) -> None:
    rng = random.Random(int(start_s * 1733))
    i0 = int(start_s * SAMPLE_RATE)
    dur = 0.16
    n = int(dur * SAMPLE_RATE)
    for k in range(n):
        idx = i0 + k
        if 0 <= idx < len(buf):
            t = k / SAMPLE_RATE
            tone = math.sin(2.0 * math.pi * 190.0 * t) * math.exp(-t * 28.0)
            noise = rng.uniform(-1.0, 1.0) * math.exp(-t * 20.0)
            buf[idx] += (tone * 0.5 + noise * 0.7) * vol


def generate_adventure_bgm() -> None:
    # 8 bars at 125 BPM (4 beats per bar = 32 beats = 15.36 seconds, seamless loop)
    bpm = 125.0
    beat = 60.0 / bpm
    total_beats = 32
    buf = [0.0] * int(total_beats * beat * SAMPLE_RATE)

    # Chord progression in G major / E minor feel: G, D, Em, C | G, Bm, C, D
    chords = [
        [55, 59, 62],  # G
        [50, 54, 57],  # D
        [52, 55, 59],  # Em
        [48, 52, 55],  # C
        [55, 59, 62],  # G
        [47, 50, 54],  # Bm
        [48, 52, 55],  # C
        [50, 54, 57],  # D
    ]
    melody = [
        # bar 1-2
        (0.0, 0.75, 74), (0.75, 0.75, 76), (1.5, 1.0, 79), (2.5, 0.5, 78), (3.0, 1.0, 74),
        (4.0, 0.75, 76), (4.75, 0.75, 74), (5.5, 1.5, 71), (7.0, 1.0, 69),
        # bar 3-4
        (8.0, 0.75, 71), (8.75, 0.75, 74), (9.5, 1.0, 76), (10.5, 0.5, 79), (11.0, 1.0, 76),
        (12.0, 1.5, 72), (13.5, 0.5, 74), (14.0, 2.0, 76),
        # bar 5-6
        (16.0, 0.75, 79), (16.75, 0.75, 78), (17.5, 1.0, 76), (18.5, 0.5, 74), (19.0, 1.0, 79),
        (20.0, 0.75, 81), (20.75, 0.75, 79), (21.5, 1.5, 78), (23.0, 1.0, 74),
        # bar 7-8
        (24.0, 0.75, 76), (24.75, 0.75, 79), (25.5, 1.0, 81), (26.5, 0.5, 79), (27.0, 1.0, 76),
        (28.0, 1.0, 78), (29.0, 1.0, 74), (30.0, 1.5, 71), (31.5, 0.5, 72),
    ]

    for bar_idx, chord in enumerate(chords):
        bar_b = bar_idx * 4
        # Walking triangle bass
        bass_root = chord[0] - 12
        bass_fifth = chord[2] - 12
        for sub, note in [(0.0, bass_root), (1.0, bass_fifth), (2.0, bass_root), (2.5, bass_root + 2), (3.0, bass_fifth)]:
            render_note(buf, (bar_b + sub) * beat, 0.45 * beat, midi_to_freq(note), osc_tri, vol=0.22, a=0.01, d=0.06, s=0.6, r=0.05)

        # Gentle arpeggio
        for step in range(8):
            note = chord[step % 3] + 12
            render_note(buf, (bar_b + step * 0.5) * beat, 0.4 * beat, midi_to_freq(note),
                        lambda p: osc_square(p, 0.25), vol=0.075, a=0.005, d=0.07, s=0.25, r=0.04)

        # Light groove drums
        add_drum_kick(buf, (bar_b + 0.0) * beat, 0.24)
        add_drum_kick(buf, (bar_b + 2.0) * beat, 0.20)
        add_drum_snare(buf, (bar_b + 1.0) * beat, 0.13)
        add_drum_snare(buf, (bar_b + 3.0) * beat, 0.14)
        for h in range(8):
            add_drum_hat(buf, (bar_b + h * 0.5) * beat, 0.06 if h % 2 else 0.09)

    for start_b, dur_b, m in melody:
        render_note(buf, start_b * beat, dur_b * beat * 0.92, midi_to_freq(m),
                    lambda p: 0.65 * osc_tri(p) + 0.35 * osc_square(p, 0.35),
                    vol=0.17, a=0.012, d=0.08, s=0.62, r=0.06)

    write_wav("bgm_adventure.wav", buf)


def generate_boss_bgm() -> None:
    # 4 driving bars at 146 BPM (~6.575s loop, doubled to 8 bars = 13.15s)
    bpm = 146.0
    beat = 60.0 / bpm
    total_beats = 32
    buf = [0.0] * int(total_beats * beat * SAMPLE_RATE)

    # D minor / Phrygian tension: Dm, Bb, Gm, A7 | Dm, C, Bb, A7
    roots = [38, 34, 43, 45, 38, 36, 34, 33]
    lead_pattern = [
        (0.0, 0.5, 62), (0.5, 0.5, 65), (1.0, 0.5, 69), (1.5, 0.5, 68),
        (2.0, 0.75, 65), (2.75, 0.75, 64), (3.5, 0.5, 62),
    ]

    for bar_idx, root in enumerate(roots):
        bar_b = bar_idx * 4
        # Driving 8th-note saw/square bass
        for step in range(8):
            n = root + (12 if step % 4 == 3 else 0)
            render_note(buf, (bar_b + step * 0.5) * beat, 0.42 * beat, midi_to_freq(n),
                        lambda p: 0.6 * osc_saw(p) + 0.4 * osc_square(p, 0.5),
                        vol=0.16, a=0.005, d=0.05, s=0.4, r=0.04)

        # Heavy beat
        add_drum_kick(buf, (bar_b + 0.0) * beat, 0.32)
        add_drum_kick(buf, (bar_b + 1.5) * beat, 0.25)
        add_drum_kick(buf, (bar_b + 2.0) * beat, 0.30)
        add_drum_snare(buf, (bar_b + 1.0) * beat, 0.20)
        add_drum_snare(buf, (bar_b + 3.0) * beat, 0.22)
        for h in range(8):
            add_drum_hat(buf, (bar_b + h * 0.5) * beat, 0.08, open_hat=(h == 7))

        # Aggressive boss melody shifted to root
        offset = root - 38
        for sb, db, m in lead_pattern:
            note = m + offset + (12 if bar_idx >= 4 else 0)
            render_note(buf, (bar_b + sb) * beat, db * beat * 0.88, midi_to_freq(note),
                        lambda p: osc_square(p, 0.22), vol=0.14, a=0.008, d=0.06, s=0.55, r=0.05)

    write_wav("bgm_boss.wav", buf)


def generate_victory_bgm() -> None:
    bpm = 132.0
    beat = 60.0 / bpm
    total_beats = 16
    buf = [0.0] * int(total_beats * beat * SAMPLE_RATE)
    notes = [
        (0.0, 0.5, 67), (0.5, 0.5, 71), (1.0, 0.5, 74), (1.5, 1.5, 79),
        (3.0, 0.5, 76), (3.5, 0.5, 79), (4.0, 2.0, 83),
        (6.0, 0.5, 79), (6.5, 0.5, 81), (7.0, 1.0, 83),
        (8.0, 0.75, 86), (8.75, 0.75, 83), (9.5, 1.0, 79), (10.5, 0.5, 81),
        (11.0, 1.0, 83), (12.0, 4.0, 86),
    ]
    chords = [(0.0, 4.0, [55, 59, 62]), (4.0, 4.0, [48, 52, 55]), (8.0, 4.0, [50, 54, 57]), (12.0, 4.0, [55, 59, 62])]
    for sb, db, ch in chords:
        for m in ch:
            render_note(buf, sb * beat, db * beat * 0.95, midi_to_freq(m), osc_tri, vol=0.14, a=0.04, d=0.2, s=0.7, r=0.2)
    for sb, db, m in notes:
        render_note(buf, sb * beat, db * beat * 0.92, midi_to_freq(m),
                    lambda p: 0.6 * osc_tri(p) + 0.4 * osc_square(p, 0.4), vol=0.20, a=0.01, d=0.08, s=0.7, r=0.12)
    write_wav("bgm_victory.wav", buf)


def generate_sfx() -> None:
    rng = random.Random(42)

    # 1. Tail lash: fast whoosh + whip crack
    dur = 0.24
    n = int(dur * SAMPLE_RATE)
    buf = []
    phase = 0.0
    for k in range(n):
        t = k / SAMPLE_RATE
        freq = 560.0 * math.exp(-t * 10.0) + 120.0
        whoosh = math.sin(2.0 * math.pi * phase) * math.exp(-t * 14.0) * 0.55
        crack = (rng.uniform(-1.0, 1.0) * math.exp(-((t - 0.065) ** 2) / 0.00025)) * 0.75
        buf.append(whoosh + crack)
        phase += freq / SAMPLE_RATE
    write_wav("sfx_lash.wav", buf)

    # 2. Trip / incapacitate human: thud + dizzy wobble
    dur = 0.42
    n = int(dur * SAMPLE_RATE)
    buf = []
    phase = 0.0
    for k in range(n):
        t = k / SAMPLE_RATE
        thud = math.sin(2.0 * math.pi * (120.0 * math.exp(-t * 18.0) + 45.0) * t) * math.exp(-t * 18.0) * 0.7
        dizzy_freq = 480.0 + 130.0 * math.sin(2.0 * math.pi * 11.0 * t)
        dizzy = osc_tri(phase) * math.exp(-t * 5.0) * 0.35
        phase += dizzy_freq / SAMPLE_RATE
        buf.append(thud + dizzy)
    write_wav("sfx_trip.wav", buf)

    # 3. Grabbed / trapped alert
    buf = [0.0] * int(0.35 * SAMPLE_RATE)
    render_note(buf, 0.0, 0.14, 290.0, osc_saw, vol=0.35, a=0.005, d=0.05, s=0.6, r=0.04)
    render_note(buf, 0.10, 0.22, 185.0, osc_saw, vol=0.40, a=0.005, d=0.08, s=0.5, r=0.08)
    write_wav("sfx_grab.wav", buf)

    # 4. Wiggle spacebar tap
    buf = [0.0] * int(0.08 * SAMPLE_RATE)
    render_note(buf, 0.0, 0.07, 520.0, osc_tri, vol=0.35, a=0.004, d=0.03, s=0.3, r=0.02)
    write_wav("sfx_wiggle.wav", buf)

    # 5. Break free escape burst
    buf = [0.0] * int(0.38 * SAMPLE_RATE)
    for i, f in enumerate([440.0, 587.3, 880.0]):
        render_note(buf, i * 0.06, 0.18, f, osc_square, vol=0.22, a=0.005, d=0.06, s=0.4, r=0.08)
    write_wav("sfx_escape.wav", buf)

    # 6. Portal enter chime
    buf = [0.0] * int(0.65 * SAMPLE_RATE)
    for i, m in enumerate([67, 71, 74, 79, 83]):
        render_note(buf, i * 0.08, 0.32, midi_to_freq(m), osc_sine, vol=0.28, a=0.01, d=0.08, s=0.5, r=0.16)
    write_wav("sfx_portal.wav", buf)

    # 7. Boss net shoot
    dur = 0.28
    n = int(dur * SAMPLE_RATE)
    buf = []
    for k in range(n):
        t = k / SAMPLE_RATE
        f = 340.0 - 200.0 * (t / dur)
        s = (math.sin(2.0 * math.pi * f * t) * 0.3 + rng.uniform(-1.0, 1.0) * 0.45) * math.exp(-t * 8.0)
        buf.append(s)
    write_wav("sfx_net.wav", buf)

    # 8. Cage hit metallic clang
    buf = [0.0] * int(0.32 * SAMPLE_RATE)
    for f, v in [(620.0, 0.30), (935.0, 0.24), (1410.0, 0.18)]:
        render_note(buf, 0.0, 0.28, f, osc_sine, vol=v, a=0.002, d=0.14, s=0.15, r=0.10)
    write_wav("sfx_cage_hit.wav", buf)

    # 9. Cage break shatter
    buf = [0.0] * int(0.75 * SAMPLE_RATE)
    for k in range(int(0.4 * SAMPLE_RATE)):
        t = k / SAMPLE_RATE
        buf[k] += rng.uniform(-1.0, 1.0) * math.exp(-t * 9.0) * 0.45
    for i, m in enumerate([62, 67, 71, 74, 79, 86]):
        render_note(buf, 0.08 + i * 0.07, 0.34, midi_to_freq(m), osc_tri, vol=0.25, a=0.005, d=0.1, s=0.5, r=0.15)
    write_wav("sfx_cage_break.wav", buf)

    # 10. Level restart / death sting
    buf = [0.0] * int(0.60 * SAMPLE_RATE)
    for i, m in enumerate([64, 60, 57, 52]):
        render_note(buf, i * 0.11, 0.25, midi_to_freq(m), osc_saw, vol=0.22, a=0.01, d=0.08, s=0.5, r=0.10)
    write_wav("sfx_gameover.wav", buf)


if __name__ == "__main__":
    generate_adventure_bgm()
    generate_boss_bgm()
    generate_victory_bgm()
    generate_sfx()
    print("Generated audio files in:", OUT_DIR)
    for f in sorted(os.listdir(OUT_DIR)):
        print(" -", f)
