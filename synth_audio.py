#!/usr/bin/env python3
"""Original synthesized BGM + SFX for Weapon Evolution RPG.
Usage: python3 -I synth.py <out_dir>
Writes WAV files, then encodes to mp3 with ffmpeg.
"""
import sys, os, subprocess, wave
import numpy as np
from scipy.signal import butter, lfilter, fftconvolve

SR = 32000
rng = np.random.default_rng(7)
out_dir = sys.argv[1]
os.makedirs(out_dir, exist_ok=True)


# ---------------------------------------------------------------- helpers
def midi(n):
    return 440.0 * 2 ** ((n - 69) / 12)


def lp(x, fc, order=2):
    b, a = butter(order, min(fc, SR * 0.45) / (SR / 2), "low")
    return lfilter(b, a, x)


def hp(x, fc, order=2):
    b, a = butter(order, fc / (SR / 2), "high")
    return lfilter(b, a, x)


def bp(x, lo, hi, order=2):
    b, a = butter(order, [lo / (SR / 2), min(hi, SR * 0.45) / (SR / 2)], "band")
    return lfilter(b, a, x)


def t_arr(dur):
    return np.arange(int(dur * SR)) / SR


def env_adsr(n, a=0.01, d=0.1, s=0.7, r=0.1):
    e = np.ones(n)
    ai, di, ri = int(a * SR), int(d * SR), int(r * SR)
    ai = max(1, min(ai, n))
    e[:ai] = np.linspace(0, 1, ai)
    di = min(di, n - ai)
    if di > 0:
        e[ai:ai + di] = np.linspace(1, s, di)
        e[ai + di:] = s
    ri = min(ri, n)
    if ri > 0:
        e[n - ri:] *= np.linspace(1, 0, ri)
    return e


def expdec(n, tau):
    return np.exp(-np.arange(n) / (tau * SR))


def osc(freq, dur, kind="saw", detune=0.0, phase=0.0):
    t = t_arr(dur)
    f = freq * (1 + detune) if np.isscalar(freq) else freq
    ph = 2 * np.pi * np.cumsum(np.broadcast_to(f, t.shape)) / SR + phase
    if kind == "sine":
        return np.sin(ph)
    if kind == "tri":
        return 2 / np.pi * np.arcsin(np.sin(ph))
    if kind == "square":
        return np.sign(np.sin(ph))
    if kind == "saw":
        return 2 * ((ph / (2 * np.pi)) % 1) - 1
    raise ValueError(kind)


def noise(dur):
    return rng.standard_normal(int(dur * SR))


def place(buf, x, start, gain=1.0, pan=0.0):
    """Mix mono x into stereo buf (2,N) at start seconds."""
    i = int(start * SR)
    if i >= buf.shape[1]:
        return
    n = min(len(x), buf.shape[1] - i)
    l = gain * np.cos((pan + 1) * np.pi / 4)
    r = gain * np.sin((pan + 1) * np.pi / 4)
    buf[0, i:i + n] += x[:n] * l
    buf[1, i:i + n] += x[:n] * r


def make_ir(dur=1.8, decay=2.6, bright=3500):
    n = int(dur * SR)
    ir = rng.standard_normal((2, n)) * np.exp(-np.arange(n) / (SR * dur / decay))
    ir = np.stack([lp(ir[0], bright), lp(ir[1], bright)])
    ir[:, :int(0.012 * SR)] *= np.linspace(0, 1, int(0.012 * SR))
    ir /= np.sqrt((ir ** 2).sum(axis=1, keepdims=True)) + 1e-9
    return ir


def reverb(buf, wet=0.25, dur=1.8, decay=2.6, bright=3500, wrap=False):
    ir = make_ir(dur, decay, bright)
    out = np.zeros((2, buf.shape[1] + ir.shape[1] - 1))
    for c in range(2):
        out[c] = fftconvolve(buf[c], ir[c])
    if wrap:  # make loopable: fold tail onto the start
        tail = out[:, buf.shape[1]:]
        res = out[:, :buf.shape[1]].copy()
        res[:, :tail.shape[1]] += tail[:, :buf.shape[1]]
        wetsig = res
    else:
        wetsig = out[:, :buf.shape[1]]
    return buf * (1 - wet * 0.5) + wetsig * wet


def soft_clip(x, drive=1.0):
    return np.tanh(x * drive) / np.tanh(drive)


def normalize(buf, peak=0.89):
    m = np.max(np.abs(buf)) + 1e-9
    return buf / m * peak


def write_wav(path, buf):
    buf = np.clip(buf, -1, 1)
    data = (buf.T * 32767).astype("<i2")
    with wave.open(path, "wb") as w:
        w.setnchannels(buf.shape[0])
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(data.tobytes())


# ---------------------------------------------------------------- instruments
def pad(freq, dur, vel=1.0):
    x = 0
    for d in (-0.006, 0.0, 0.007):
        x = x + osc(freq, dur, "saw", d) * 0.33
    x = lp(x, 1400 + 600 * vel)
    return x * env_adsr(len(x), 0.45, 0.3, 0.8, 0.7) * vel


def strings(freq, dur, vel=1.0):
    t = t_arr(dur)
    vib = 1 + 0.003 * np.sin(2 * np.pi * 5.2 * t) * np.minimum(1, t / 0.6)
    x = 0
    for d in (-0.004, 0.003):
        x = x + osc(freq * vib, dur, "saw", d) * 0.5
    x = lp(x, 2200)
    return x * env_adsr(len(x), 0.25, 0.2, 0.85, 0.35) * vel


def pluck(freq, dur=0.9, vel=1.0):
    n = int(dur * SR)
    x = osc(freq, dur, "tri") * 0.6 + osc(freq * 2, dur, "sine") * 0.25 + osc(freq * 3, dur, "sine") * 0.1
    return lp(x, 3500) * expdec(n, 0.28) * vel * env_adsr(n, 0.004, 0.01, 1.0, 0.05)


def harp(freq, dur=1.4, vel=1.0):
    n = int(dur * SR)
    x = osc(freq, dur, "sine") + 0.4 * osc(freq * 2, dur, "sine") * expdec(n, 0.2) + 0.15 * osc(freq * 4.01, dur, "sine") * expdec(n, 0.08)
    return x * expdec(n, 0.5) * vel * env_adsr(n, 0.002, 0.01, 1.0, 0.1)


def bass(freq, dur, vel=1.0):
    n = int(dur * SR)
    x = osc(freq, dur, "saw") * 0.5 + osc(freq, dur, "sine") * 0.7
    x = lp(x, 520)
    return x * env_adsr(n, 0.01, 0.1, 0.8, 0.12) * vel


def lead(freq, dur, vel=1.0, kind="square"):
    n = int(dur * SR)
    t = t_arr(dur)
    vib = 1 + 0.004 * np.sin(2 * np.pi * 5.5 * t) * np.minimum(1, t / 0.25)
    x = osc(freq * vib, dur, kind) * 0.5 + osc(freq * vib, dur, "saw", 0.004) * 0.35
    x = lp(x, 2600)
    return x * env_adsr(n, 0.02, 0.08, 0.7, 0.12) * vel


def flute(freq, dur, vel=1.0):
    n = int(dur * SR)
    t = t_arr(dur)
    vib = 1 + 0.005 * np.sin(2 * np.pi * 5.0 * t) * np.minimum(1, t / 0.3)
    x = osc(freq * vib, dur, "sine") + 0.2 * osc(freq * 2 * vib, dur, "sine")
    x = x + 0.04 * lp(noise(dur), 3000)
    return x * env_adsr(n, 0.06, 0.1, 0.8, 0.15) * vel


def kick(vel=1.0, dur=0.4):
    t = t_arr(dur)
    f = 45 + 110 * np.exp(-t * 28)
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 9)
    return x * vel


def taiko(vel=1.0, dur=0.9):
    t = t_arr(dur)
    f = 70 + 80 * np.exp(-t * 14)
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 4.2)
    x += 0.25 * lp(noise(dur), 900) * np.exp(-t * 18)
    return x * vel


def snare(vel=1.0, dur=0.25):
    t = t_arr(dur)
    x = hp(noise(dur), 1500) * np.exp(-t * 22) * 0.7 + np.sin(2 * np.pi * 190 * t) * np.exp(-t * 28) * 0.5
    return x * vel


def hat(vel=1.0, dur=0.08):
    t = t_arr(dur)
    return hp(noise(dur), 6500) * np.exp(-t * 60) * vel * 0.4


def bell(freq, dur=2.0, vel=1.0):
    n = int(dur * SR)
    x = 0
    for r, a in ((1, 1), (2.76, 0.4), (5.4, 0.25), (8.93, 0.1)):
        x = x + a * osc(freq * r, dur, "sine")
    return x * expdec(n, 0.7) * vel * env_adsr(n, 0.001, 0.01, 1.0, 0.1)


def cymbal(dur=2.5, vel=1.0):
    t = t_arr(dur)
    return hp(noise(dur), 4000) * np.exp(-t * 2.2) * vel * 0.5


# ---------------------------------------------------------------- music composer
NOTE = {"C": 0, "D": 2, "E": 4, "F": 5, "G": 7, "A": 9, "B": 11}


def n(name):
    """'D3' / 'F#4' / 'Bb2' -> midi"""
    base = NOTE[name[0]]
    i = 1
    if name[i] in "#b":
        base += 1 if name[i] == "#" else -1
        i += 1
    return 12 * (int(name[i:]) + 1) + base


def compose(name, bpm, bars, chords, progression_fn, bpb=4):
    """chords: list of (root_midi_triad list) per bar; progression_fn(buf, bar, t0, spb, chord)"""
    spb = 60.0 / bpm
    total = bars * bpb * spb
    buf = np.zeros((2, int(total * SR)))
    for b in range(bars):
        progression_fn(buf, b, b * bpb * spb, spb, chords[b % len(chords)])
    return buf


def chord_notes(root, kind):
    iv = {"m": (0, 3, 7), "M": (0, 4, 7), "m7": (0, 3, 7, 10), "M7": (0, 4, 7, 11), "sus": (0, 5, 7), "dim": (0, 3, 6)}[kind]
    return [root + i for i in iv]


# ---- Track: title (D minor, majestic)
def track_title():
    bpm = 72
    prog = [("D3", "m"), ("Bb2", "M"), ("F3", "M"), ("C3", "M"),
            ("D3", "m"), ("Bb2", "M"), ("G3", "m"), ("A2", "M")]
    chords = [(n(r), k) for r, k in prog]
    mel = {  # bar -> list of (beat, note, len beats)
        0: [(0, "A4", 3), (3, "G4", 1)], 1: [(0, "F4", 2), (2, "D4", 2)],
        2: [(0, "A4", 2), (2, "C5", 2)], 3: [(0, "G4", 4)],
        4: [(0, "D5", 3), (3, "C5", 1)], 5: [(0, "Bb4", 2), (2, "A4", 2)],
        6: [(0, "G4", 2), (2, "Bb4", 2)], 7: [(0, "A4", 3.5)],
    }

    def fn(buf, bar, t0, spb, ch):
        root, kind = ch
        notes = chord_notes(root, kind)
        # pad + strings
        for m in notes:
            place(buf, pad(midi(m + 12), 4 * spb, 0.55), t0, 0.28, pan=-0.3 + 0.1 * (m % 3))
            place(buf, strings(midi(m + 24), 4 * spb, 0.5), t0, 0.16, pan=0.3)
        place(buf, bass(midi(root - 12), 4 * spb, 0.9), t0, 0.5)
        # harp arpeggio
        arp = [notes[0] + 12, notes[1] + 12, notes[2] + 12, notes[1] + 24, notes[2] + 12, notes[1] + 12, notes[0] + 24, notes[2] + 12]
        for i, m in enumerate(arp):
            place(buf, harp(midi(m + 12), 1.4, 0.8), t0 + i * spb / 2, 0.22, pan=-0.5 + (i % 4) * 0.33)
        # slow taiko on beat 1, 3 (soft)
        place(buf, taiko(0.8), t0, 0.5)
        if bar % 2 == 1:
            place(buf, taiko(0.5), t0 + 2 * spb, 0.35)
        # melody: flute-ish lead
        for beat, nm, ln in mel.get(bar % 8, []):
            place(buf, flute(midi(n(nm)), ln * spb, 0.9), t0 + beat * spb, 0.28, pan=0.1)
            place(buf, strings(midi(n(nm) - 12), ln * spb, 0.5), t0 + beat * spb, 0.11, pan=-0.2)
        if bar >= 8:  # section B: octave flute + high strings + denser harp
            for beat, nm, ln in mel.get(bar % 8, []):
                place(buf, flute(midi(n(nm) + 12), ln * spb, 0.8), t0 + beat * spb, 0.12, pan=0.4)
                place(buf, strings(midi(n(nm)), ln * spb, 0.7), t0 + beat * spb, 0.12, pan=-0.4)
            place(buf, taiko(0.6), t0 + 1 * spb, 0.3)
            place(buf, taiko(0.6), t0 + 3 * spb, 0.3)
        if bar % 8 == 7:
            place(buf, cymbal(3.0, 0.6), t0 + 3 * spb, 0.5)

    buf = compose("title", bpm, 16, chords, fn)
    return reverb(buf, 0.38, 2.4, 2.8, 3000, wrap=True)


# ---- Track: field (A major-ish adventure, light and walking pulse) — G major / E minor
def track_field():
    bpm = 104
    prog = [("G3", "M"), ("D3", "M"), ("E3", "m"), ("C3", "M"),
            ("G3", "M"), ("D3", "M"), ("C3", "M"), ("D3", "sus")]
    chords = [(n(r), k) for r, k in prog]
    mel = {
        0: [(0, "B4", 1), (1, "D5", 1), (2, "G5", 2)],
        1: [(0, "F#5", 1.5), (1.5, "D5", .5), (2, "A4", 2)],
        2: [(0, "G4", 1), (1, "B4", 1), (2, "E5", 2)],
        3: [(0, "D5", 2), (2, "C5", 1), (3, "B4", 1)],
        4: [(0, "B4", 1), (1, "D5", 1), (2, "G5", 1), (3, "A5", 1)],
        5: [(0, "F#5", 2), (2, "D5", 2)],
        6: [(0, "E5", 1), (1, "G5", 1), (2, "C6", 1), (3, "B5", 1)],
        7: [(0, "A5", 3), (3, "F#5", 1)],
    }

    def fn(buf, bar, t0, spb, ch):
        root, kind = ch
        notes = chord_notes(root, kind)
        # walking bass pulse eighths
        for i in range(8):
            m = root - 12 + (0 if i % 4 != 3 else 7)
            if i % 2 == 0 or i in (3, 7):
                place(buf, bass(midi(m), spb * 0.45, 0.8), t0 + i * spb / 2, 0.45)
        # chord stabs on offbeats (pluck)
        for i in (1, 3, 5, 7):
            for m in notes:
                place(buf, pluck(midi(m + 12), 0.45, 0.6), t0 + i * spb / 2, 0.12, pan=0.2 * (m % 3 - 1))
        # pad underneath
        for m in notes:
            place(buf, pad(midi(m + 12), 4 * spb, 0.4), t0, 0.16)
        # percussion
        place(buf, kick(0.9), t0, 0.55)
        place(buf, kick(0.7), t0 + 2.5 * spb, 0.4)
        place(buf, snare(0.7), t0 + 1 * spb, 0.35)
        place(buf, snare(0.8), t0 + 3 * spb, 0.35)
        for i in range(8):
            place(buf, hat(0.6 + 0.3 * (i % 2)), t0 + i * spb / 2, 0.3, pan=0.4)
        # melody (flute + pluck double)
        for beat, nm, ln in mel.get(bar % 8, []):
            place(buf, flute(midi(n(nm)), ln * spb * 0.95, 0.9), t0 + beat * spb, 0.28, pan=0.15)
            place(buf, pluck(midi(n(nm) + 12), 0.5, 0.5), t0 + beat * spb, 0.08, pan=-0.3)
        if bar >= 8:  # section B: sixteenth arpeggio sparkle + lead double + open hat
            for i in range(8):
                m = notes[i % len(notes)] + 24
                place(buf, pluck(midi(m), 0.35, 0.5), t0 + i * spb / 2 + spb / 4, 0.09, pan=-0.5 + 0.14 * i)
            for beat, nm, ln in mel.get(bar % 8, []):
                place(buf, lead(midi(n(nm)), ln * spb * 0.9, 0.7, "square"), t0 + beat * spb, 0.09, pan=-0.2)
            place(buf, snare(0.5), t0 + 3.5 * spb, 0.3)

    buf = compose("field", bpm, 16, chords, fn)
    return reverb(buf, 0.22, 1.5, 2.6, 4000, wrap=True)


# ---- Track: boss (E minor, driving, ominous)
def track_boss():
    bpm = 138
    prog = [("E2", "m"), ("E2", "m"), ("C3", "M"), ("D3", "M"),
            ("E2", "m"), ("G2", "M"), ("F2", "M"), ("B2", "M")]
    chords = [(n(r), k) for r, k in prog]
    mel = {
        0: [(0, "E5", 1), (1.5, "E5", .5), (2, "G5", 1), (3, "F#5", 1)],
        1: [(0, "E5", 2), (2, "B4", 2)],
        2: [(0, "C6", 1), (1.5, "B5", .5), (2, "G5", 1), (3, "E5", 1)],
        3: [(0, "F#5", 2), (2, "A5", 2)],
        4: [(0, "E5", 1), (1.5, "E5", .5), (2, "G5", 1), (3, "B5", 1)],
        5: [(0, "D6", 2), (2, "B5", 2)],
        6: [(0, "C6", 1), (1, "A5", 1), (2, "F5", 2)],
        7: [(0, "D#6", 1), (1, "B5", 1), (2, "F#5", 1), (3, "D#5", 1)],
    }

    def fn(buf, bar, t0, spb, ch):
        root, kind = ch
        notes = chord_notes(root, kind)
        # sixteenth ostinato bass (palm-muted saw)
        for i in range(16):
            m = root + (0 if i % 8 not in (3, 6, 7) else 12 if i % 8 == 6 else 7)
            x = lp(osc(midi(m), spb * 0.24, "saw"), 700) * env_adsr(int(spb * 0.24 * SR), 0.003, 0.05, 0.5, 0.04)
            place(buf, x, t0 + i * spb / 4, 0.38 if i % 4 == 0 else 0.26)
        # power-chord strings on bar start
        for m in notes:
            place(buf, strings(midi(m + 12), 4 * spb, 0.9), t0, 0.16, pan=0.3 * (m % 3 - 1))
        # taiko ostinato
        for i, v in enumerate([1, 0, .6, 0, 1, 0, .6, .7]):
            if v:
                place(buf, taiko(v), t0 + i * spb / 2, 0.5)
        place(buf, snare(0.9), t0 + spb, 0.4)
        place(buf, snare(0.9), t0 + 3 * spb, 0.4)
        for i in range(8):
            place(buf, hat(0.8), t0 + i * spb / 2, 0.25, pan=-0.3 if i % 2 else 0.3)
        # lead
        for beat, nm, ln in mel.get(bar % 8, []):
            place(buf, lead(midi(n(nm)), ln * spb * 0.95, 0.9, "saw"), t0 + beat * spb, 0.2, pan=0.1)
        if bar >= 8:  # section B: octave-up lead, extra fills
            for beat, nm, ln in mel.get(bar % 8, []):
                place(buf, lead(midi(n(nm) + 12), ln * spb * 0.9, 0.7, "square"), t0 + beat * spb, 0.09, pan=-0.2)
            place(buf, snare(0.6), t0 + 3.5 * spb, 0.35)
            place(buf, snare(0.5), t0 + 3.75 * spb, 0.35)
        if bar % 4 == 3:
            place(buf, cymbal(1.8, 0.8), t0 + 3 * spb, 0.4)

    buf = compose("boss", bpm, 16, chords, fn)
    return reverb(soft_clip(buf, 1.4), 0.2, 1.3, 2.4, 3500, wrap=True)


# ---- Track: dungeon (C minor, mysterious, sparse)
def track_dungeon():
    bpm = 80
    prog = [("C3", "m"), ("Ab2", "M"), ("Eb3", "M"), ("Bb2", "M"),
            ("C3", "m"), ("Ab2", "M"), ("F3", "m"), ("G2", "M")]
    chords = [(n(r), k) for r, k in prog]
    mel = {
        0: [(0, "G4", 2), (2.5, "Eb5", 1.5)], 2: [(0, "D5", 2), (2.5, "Bb4", 1.5)],
        4: [(0, "G4", 2), (2.5, "C5", 1.5)], 6: [(0, "F5", 2), (2.5, "D5", 1.5)],
        7: [(0, "B4", 3)],
    }

    def fn(buf, bar, t0, spb, ch):
        root, kind = ch
        notes = chord_notes(root, kind)
        for m in notes:
            place(buf, pad(midi(m + 12), 4 * spb, 0.5), t0, 0.22, pan=0.4 * (m % 3 - 1))
        place(buf, bass(midi(root - 12), 4 * spb, 0.9), t0, 0.5)
        # low heartbeat drum
        place(buf, taiko(0.9), t0, 0.5)
        place(buf, taiko(0.5), t0 + 0.75 * spb, 0.3)
        # sparse bells (arp)
        for i in range(4):
            m = notes[(i * 2) % len(notes)] + 24
            place(buf, bell(midi(m), 2.2, 0.7), t0 + (i + 0.5) * spb, 0.12, pan=-0.6 + i * 0.4)
        for beat, nm, ln in mel.get(bar % 8, []):
            place(buf, flute(midi(n(nm)), ln * spb, 0.8), t0 + beat * spb, 0.2, pan=-0.1)
        if bar >= 8:  # section B: second flute line a fifth up + extra bells
            for beat, nm, ln in mel.get(bar % 8, []):
                place(buf, flute(midi(n(nm) + 7), ln * spb, 0.7), t0 + beat * spb, 0.1, pan=0.3)
            for i in range(4):
                place(buf, bell(midi(notes[(i + 1) % len(notes)] + 36), 1.6, 0.6), t0 + i * spb + spb / 4, 0.07, pan=0.5 - 0.3 * i)
        # eerie high drone swell every 4 bars
        if bar % 4 == 0:
            sw = osc(midi(root + 31), 8 * spb, "sine") * np.sin(np.linspace(0, np.pi, int(8 * spb * SR)))
            place(buf, sw, t0, 0.1, pan=0.5)

    buf = compose("dungeon", bpm, 16, chords, fn)
    return reverb(buf, 0.45, 3.0, 2.8, 2800, wrap=True)


# ---------------------------------------------------------------- SFX
def fx_swing(variant=0, dur=0.28):
    t = t_arr(dur)
    nz = noise(dur)
    lo = 600 + 250 * variant
    a = bp(nz, lo, lo + 1800) * np.sin(np.pi * np.clip(t / dur, 0, 1)) ** 1.5
    b = bp(nz, 2500 + 300 * variant, 6500) * np.sin(np.pi * np.clip((t / dur) ** 0.7, 0, 1)) ** 2 * 0.5
    return a + b


def fx_hit(heavy=False):
    dur = 0.28 if not heavy else 0.4
    t = t_arr(dur)
    thump = np.sin(2 * np.pi * np.cumsum(120 * np.exp(-t * 25) + 60) / SR) * np.exp(-t * 18)
    crack = hp(noise(dur), 1200) * np.exp(-t * 55) * 0.8
    metal = (osc(1800, dur, "sine") + osc(2750, dur, "sine") * .6) * np.exp(-t * 35) * 0.2
    x = thump * 0.9 + crack + metal
    if heavy:
        x += np.sin(2 * np.pi * 55 * t) * np.exp(-t * 9) * 0.7
    return x


def fx_slash_hit():
    dur = 0.22
    t = t_arr(dur)
    return hp(noise(dur), 2500) * np.exp(-t * 28) * 0.8 + osc(2400, dur, "sine") * np.exp(-t * 40) * 0.25


def fx_enemy_die():
    dur = 0.6
    t = t_arr(dur)
    f = 420 * np.exp(-t * 3.5) + 80
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 6)
    x += lp(noise(dur), 1800) * np.exp(-t * 8) * 0.5
    # tiny gloopy pop
    x += np.sin(2 * np.pi * 200 * t) * np.exp(-t * 35) * 0.5
    return x


def fx_player_hurt():
    dur = 0.34
    t = t_arr(dur)
    f = 260 * np.exp(-t * 6) + 90
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 12) * 0.8
    x += lp(noise(dur), 1200) * np.exp(-t * 20) * 0.5
    return x


def fx_boss_slam():
    dur = 0.9
    t = t_arr(dur)
    x = np.sin(2 * np.pi * np.cumsum(70 * np.exp(-t * 5) + 32) / SR) * np.exp(-t * 4.5)
    x += lp(noise(dur), 700) * np.exp(-t * 7) * 0.8
    x += hp(noise(dur), 3000) * np.exp(-t * 30) * 0.2
    return x


def fx_player_down():
    dur = 1.2
    t = t_arr(dur)
    f = 330 * np.exp(-t * 1.6) + 40
    x = osc(f, dur, "tri") * np.exp(-t * 2.6) * 0.8
    x += lp(noise(dur), 600) * np.exp(-t * 5) * 0.4
    return x


def fx_dodge():
    dur = 0.3
    t = t_arr(dur)
    nz = noise(dur)
    x = bp(nz, 400, 2000) * np.sin(np.pi * np.clip(t / dur, 0, 1)) ** 1.2
    x += lp(noise(dur), 300) * np.exp(-t * 20) * 0.5
    return x


def fx_step():
    dur = 0.12
    t = t_arr(dur)
    return lp(noise(dur), 1100) * np.exp(-t * 38) * 0.9 + np.sin(2 * np.pi * 85 * t) * np.exp(-t * 40) * 0.3


def fx_gather():
    dur = 0.45
    t = t_arr(dur)
    pop = np.sin(2 * np.pi * np.cumsum(500 + 700 * (t / dur)) / SR) * np.exp(-t * 7)
    sp = bell(1760, 0.45, 0.6) * 0.5
    x = pop * 0.5 + sp[:len(t)]
    x += lp(noise(dur), 2500) * np.exp(-t * 20) * 0.2
    return x


def fx_chest():
    dur = 1.1
    out = np.zeros(int(dur * SR))
    creak = osc(180 + 80 * np.sin(2 * np.pi * 9 * t_arr(0.25)), 0.25, "saw")
    creak = lp(creak, 700) * np.sin(np.pi * np.linspace(0, 1, len(creak))) * 0.4
    out[:len(creak)] += creak
    for i, m in enumerate([79, 83, 86, 91]):
        b = bell(midi(m), 0.8, 0.8) * 0.45
        s = int((0.22 + i * 0.07) * SR)
        out[s:s + len(b)] += b[:len(out) - s]
    return out


def fx_coin():
    dur = 0.5
    out = np.zeros(int(dur * SR))
    for i, f in enumerate((1318.5, 1760)):
        x = (osc(f, 0.35, "square") * 0.3 + osc(f * 2, 0.35, "sine") * 0.2) * expdec(int(0.35 * SR), 0.12)
        s = int(i * 0.07 * SR)
        out[s:s + len(x)] += x
    return out


def fx_ui_click():
    dur = 0.08
    t = t_arr(dur)
    return (np.sin(2 * np.pi * 900 * t) * 0.5 + np.sin(2 * np.pi * 1800 * t) * 0.2) * np.exp(-t * 55)


def fx_panel_open():
    dur = 0.28
    t = t_arr(dur)
    f = 300 + 500 * (t / dur)
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.sin(np.pi * np.clip(t / dur, 0, 1)) * 0.35
    x += lp(noise(dur), 4000) * np.exp(-t * 30) * 0.15
    return x


def fx_panel_close():
    dur = 0.22
    t = t_arr(dur)
    f = 800 - 450 * (t / dur)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 14) * 0.35


def fx_error():
    dur = 0.3
    out = np.zeros(int(dur * SR))
    for i in range(2):
        x = osc(160, 0.12, "square") * 0.35 * env_adsr(int(0.12 * SR), 0.005, 0.02, 0.8, 0.03)
        s = int(i * 0.14 * SR)
        out[s:s + len(x)] += lp(x, 900)
    return out


def arp_notes(midis, step=0.08, tail=0.7, kind="square", vel=0.5, harm=True):
    total = step * (len(midis) - 1) + tail
    out = np.zeros(int(total * SR) + 8)
    for i, m in enumerate(midis):
        d = tail
        x = osc(midi(m), d, kind) * 0.3 + osc(midi(m) * 2, d, "sine") * 0.15
        x = lp(x, 4200) * env_adsr(len(x), 0.004, 0.06, 0.5, d * 0.5) * expdec(len(x), 0.6)
        s = int(i * step * SR)
        out[s:s + len(x)] += x * vel
    return out


def fx_enhance_success():
    x = arp_notes([72, 76, 79, 84, 88], 0.07, 0.8, "square", 0.55)
    ring = bell(midi(96), 1.2, 0.5) * 0.35
    out = np.zeros(max(len(x), int(0.3 * SR) + len(ring)))
    out[:len(x)] += x
    out[int(0.3 * SR):int(0.3 * SR) + len(ring)] += ring
    return out


def fx_enhance_fail():
    dur = 0.9
    t = t_arr(dur)
    f = 330 * np.exp(-t * 2.2) + 70
    x = osc(f, dur, "saw") * 0.35 * np.exp(-t * 3)
    x = lp(x, 900)
    x += hp(noise(dur), 3500) * np.exp(-t * 20) * 0.35          # glass-shatter
    x += bell(midi(55), 0.9, 0.5)[:len(t)] * 0.25
    return x


def fx_enhance_start():
    dur = 0.5
    t = t_arr(dur)
    # anvil hits
    out = np.zeros(int(dur * SR))
    for i in range(2):
        x = bell(900 + 150 * i, 0.4, 0.8)[:int(0.4 * SR)] * 0.5
        x += np.pad(hp(noise(0.08), 2500) * np.exp(-t_arr(0.08) * 60) * 0.7, (0, int(0.32 * SR)))
        s = int(i * 0.18 * SR)
        out[s:s + len(x)] += x[:len(out) - s]
    return out


def fx_protect():
    x = arp_notes([67, 74, 79], 0.09, 0.7, "sine", 0.7)
    return x


def fx_evolution(final=False):
    dur = 4.2 if final else 3.0
    out = np.zeros(int(dur * SR))
    t = t_arr(dur)
    # rising sweep
    f = 220 * (2 ** (np.linspace(0, 2.2, len(t))))
    sweep = np.sin(2 * np.pi * np.cumsum(f) / SR) * (np.linspace(0, 1, len(t)) ** 2) * 0.2
    sweep += lp(noise(dur), 6000) * np.linspace(0, 1, len(t)) ** 3 * 0.2
    sweep[int(1.4 * SR):] *= 0
    out += sweep
    # climax chord
    s0 = int(1.35 * SR)
    chord = [62, 69, 74, 78, 81, 86] if final else [60, 67, 72, 76, 79, 84]
    for m in chord:
        d = dur - 1.35
        x = (osc(midi(m), d, "saw", .004) * .25 + osc(midi(m) * 2, d, "sine") * .2)
        x = lp(x, 3500) * env_adsr(len(x), .01, .3, .6, 1.2)
        out[s0:s0 + len(x)] += x * 0.5
    b = bell(midi(chord[-1] + 12), 2.4, 1) * 0.4
    out[s0:s0 + len(b)] += b[:len(out) - s0]
    for sig, g in ((taiko(1.0, 0.8), 0.7), (cymbal(2.0, 0.8), 0.5)):
        m = min(len(sig), len(out) - s0)
        out[s0:s0 + m] += sig[:m] * g
    return out


def fx_victory():
    dur = 2.6
    out = np.zeros(int(dur * SR))
    seq = [(67, 0), (72, .16), (76, .32), (79, .48), (84, .8)]
    for m, s in seq:
        d = 0.7 if s < .8 else 1.6
        x = lead(midi(m), d, 0.8, "square") * 0.5 + strings(midi(m - 12), d, 0.6) * 0.3
        i = int(s * SR)
        out[i:i + len(x)] += x[:len(out) - i]
    b = bell(midi(96), 1.6, 0.5) * 0.4
    out[int(.8 * SR):int(.8 * SR) + len(b)] += b[:len(out) - int(.8 * SR)]
    return out


def fx_sword_get():
    x = arp_notes([76, 79, 83, 88], 0.09, 1.0, "square", 0.5)
    b = bell(midi(100), 1.5, .5) * 0.3
    out = np.zeros(max(len(x), int(.25 * SR) + len(b)))
    out[:len(x)] += x
    out[int(.25 * SR):int(.25 * SR) + len(b)] += b
    return out


def fx_boss_appear():
    dur = 2.4
    t = t_arr(dur)
    out = np.zeros(int(dur * SR))
    for k in range(3):
        x = taiko(1.0, 0.9) * (1 - k * .15)
        s = int((k * 0.5) * SR)
        out[s:s + len(x)] += x
    drone = osc(41.2, dur, "saw") * 0.35 + osc(41.2 * 1.5, dur, "saw") * 0.2
    drone = lp(drone, 400) * env_adsr(len(drone), 0.8, 0.2, 0.8, 0.9)
    out += drone * 0.9
    out += hp(noise(dur), 5000) * env_adsr(len(t), 1.2, .1, .5, .8) * 0.12
    out[int(1.5 * SR):int(1.5 * SR) + int(.9 * SR)] += taiko(1.0, .9) * 1.1
    return out


def fx_portal():
    dur = 1.6
    t = t_arr(dur)
    f = 180 + 700 * (t / dur) ** 2
    x = np.sin(2 * np.pi * np.cumsum(f) / SR + 2 * np.sin(2 * np.pi * 7 * t)) * 0.4
    x += osc(f * 1.5, dur, "tri") * 0.15
    x *= np.sin(np.pi * np.clip(t / dur, 0, 1)) ** 0.8
    x += lp(noise(dur), 3000) * np.sin(np.pi * np.clip(t / dur, 0, 1)) * 0.12
    return x


def fx_wave_clear():
    x = arp_notes([67, 71, 74, 79], 0.1, 0.9, "square", 0.5)
    return x


def fx_dungeon_clear():
    return fx_victory()


def fx_merchant():
    out = np.zeros(int(1.6 * SR))
    for i, m in enumerate([88, 91, 88, 95]):
        b = bell(midi(m), 1.1, 0.8) * 0.4
        s = int(i * 0.18 * SR)
        out[s:s + len(b)] += b[:len(out) - s]
    return out


def fx_buy():
    return fx_coin() * 0.9


def fx_craft():
    x = fx_enhance_start() * 0.8
    y = arp_notes([76, 83], 0.1, 0.6, "square", 0.4)
    out = np.zeros(max(len(x), len(y) + int(0.4 * SR)))
    out[:len(x)] += x
    out[int(0.4 * SR):int(0.4 * SR) + len(y)] += y
    return out


def fx_enchant():
    dur = 1.1
    t = t_arr(dur)
    sh = bell(midi(91), 1.1, .6)[:len(t)] * 0.3
    zap = hp(noise(dur), 2500) * np.exp(-t * 10) * 0.25
    gl = np.sin(2 * np.pi * np.cumsum(600 + 1800 * (t / dur)) / SR) * np.exp(-t * 5) * 0.3
    return sh + zap + gl


def fx_dismantle():
    dur = 0.7
    t = t_arr(dur)
    x = hp(noise(dur), 1500) * np.exp(-t * 9) * 0.5
    h = fx_hit(True)
    x[:len(h)] += h[:len(x)] * 0.5
    return x


def fx_equip():
    dur = 0.4
    t = t_arr(dur)
    x = bp(noise(dur), 2000, 7000) * np.exp(-t * 16) * 0.5
    x += bell(1480, 0.4, 0.6)[:len(t)] * 0.3
    return x


def fx_heal():
    return arp_notes([74, 79, 83, 86], 0.06, 0.9, "sine", 0.7)


def fx_buff():
    dur = 0.8
    t = t_arr(dur)
    f = 330 * 2 ** (t / dur)
    return (np.sin(2 * np.pi * np.cumsum(f) / SR) + 0.4 * osc(f * 2, dur, "sine")) * np.sin(np.pi * np.clip(t / dur, 0, 1)) ** 0.7 * 0.35


# ---- Skills (kind 0..9)
def fx_skill(kind):
    k = kind % 10
    if k == 0:   # slash wind
        x = np.pad(fx_swing(2, 0.4) * 1.1, (0, int(0.15 * SR)))
        ping = osc(1800, 0.3, "sine") * expdec(int(.3 * SR), .12) * .15
        s0 = int(.08 * SR)
        m = min(len(ping), len(x) - s0)
        x[s0:s0 + m] += ping[:m]
        return x
    if k == 1:   # AoE quake
        dur = 0.9
        t = t_arr(dur)
        x = np.sin(2 * np.pi * np.cumsum(90 * np.exp(-t * 6) + 35) / SR) * np.exp(-t * 4.5)
        x += lp(noise(dur), 900) * np.exp(-t * 7) * 0.8
        x += fx_swing(1, dur) * 0.4
        return x
    if k == 2:   # dash
        return np.pad(fx_dodge() * 1.3, (0, int(0.1 * SR)))
    if k == 3:   # guard shield
        dur = 0.9
        t = t_arr(dur)
        x = (osc(440, dur, "sine") + osc(660, dur, "sine") * .7 + osc(880, dur, "sine") * .4) * np.sin(np.pi * np.clip(t / dur, 0, 1)) ** .6 * np.exp(-t * 1.3) * 0.3
        x += lp(noise(dur), 2200) * np.exp(-t * 10) * 0.2
        return x
    if k == 4:   # heal
        return fx_heal()
    if k == 5:   # fire blast
        dur = 1.0
        t = t_arr(dur)
        x = lp(noise(dur), 2500) * np.exp(-t * 4) * (1 - np.exp(-t * 60)) * 0.9
        x += np.sin(2 * np.pi * np.cumsum(120 * np.exp(-t * 5) + 45) / SR) * np.exp(-t * 6) * 0.8
        return x
    if k == 6:   # ice
        dur = 0.9
        t = t_arr(dur)
        x = sum(bell(f, 0.9, 0.6)[:len(t)] * a for f, a in ((2093, .25), (2637, .22), (3136, .2)))
        x += hp(noise(dur), 5000) * np.exp(-t * 14) * 0.3
        return x
    if k == 7:   # lightning / pierce
        dur = 0.7
        t = t_arr(dur)
        x = hp(noise(dur), 1800) * np.exp(-t * 14) * (0.6 + 0.4 * np.sign(np.sin(2 * np.pi * 60 * t)))
        x += np.sin(2 * np.pi * np.cumsum(2400 * np.exp(-t * 20) + 200) / SR) * np.exp(-t * 14) * 0.4
        x += np.sin(2 * np.pi * 60 * t) * np.exp(-t * 8) * 0.4
        return x
    if k == 8:   # buff
        return fx_buff()
    # k == 9 ultimate
    dur = 2.0
    t = t_arr(dur)
    x = np.sin(2 * np.pi * np.cumsum(220 * 2 ** (t * 1.2)) / SR) * np.exp(-t * 1.0) * 0.2 * np.minimum(1, t / .6)
    imp = int(0.7 * SR)
    sl = fx_boss_slam()
    m = min(len(sl), len(x) - imp)
    x[imp:imp + m] += sl[:m] * 1.1
    b = bell(midi(84), 1.2, .6)
    x[imp:imp + len(b)] += b[:len(x) - imp] * .25
    return x


# ---------------------------------------------------------------- render + encode
def mono_to_stereo(x, wet=0.0, width=0.0):
    x = np.asarray(x, dtype=float)
    st = np.stack([x, x])
    if wet > 0:
        st = reverb(np.pad(st, ((0, 0), (0, int(0.4 * SR)))), wet, 0.9, 3.0, 5000)
    return st


def finish_sfx(x, peak=0.85, fade_ms=8, wet=0.0):
    x = np.asarray(x, dtype=float)
    x = x - np.mean(x)
    x = hp(x, 25, 1)
    st = mono_to_stereo(x, wet)
    st = normalize(st, peak)
    n_ = int(fade_ms / 1000 * SR)
    st[:, -n_:] *= np.linspace(1, 0, n_)
    st[:, :16] *= np.linspace(0, 1, 16)
    # trim trailing silence
    amp = np.max(np.abs(st), axis=0)
    idx = np.where(amp > 0.004)[0]
    if len(idx):
        st = st[:, :min(st.shape[1], idx[-1] + int(0.05 * SR))]
    return st


def encode(wav, mp3, br="96k", mono=False):
    cmd = ["ffmpeg", "-y", "-loglevel", "error", "-i", wav, "-codec:a", "libmp3lame", "-b:a", br]
    if mono:
        cmd += ["-ac", "1"]
    cmd.append(mp3)
    subprocess.run(cmd, check=True)


# ---------------------------------------------------------------- v1.0 zone tracks
def _zone_track(bpm, prog, mel, style, wet=(0.3, 2.2, 2.6, 3500)):
    chords = [(n(r), k) for r, k in prog]

    def fn(buf, bar, t0, spb, ch):
        root, kind = ch
        notes = chord_notes(root, kind)
        B = bar >= 8
        if style == "town":
            for m in notes:
                place(buf, pad(midi(m + 12), 4 * spb, 0.35), t0, 0.12)
            for i in range(8):  # gentle arpeggio
                m = notes[i % len(notes)] + (12 if i % 4 < 2 else 24)
                place(buf, harp(midi(m), 1.0, 0.6), t0 + i * spb / 2, 0.16, pan=-0.4 + 0.1 * i)
            place(buf, bass(midi(root - 12), 2 * spb, 0.7), t0, 0.35)
            place(buf, bass(midi(root - 5), 2 * spb, 0.6), t0 + 2 * spb, 0.28)
            if B:
                for i in (1, 3):
                    place(buf, hat(0.4), t0 + i * spb, 0.2, pan=0.4)
            for beat, nm, ln in mel.get(bar % 8, []):
                place(buf, flute(midi(n(nm)), ln * spb * 0.95, 0.9), t0 + beat * spb, 0.26, pan=0.15)
        elif style == "crystal":
            for m in notes:
                place(buf, pad(midi(m + 12), 4 * spb, 0.4), t0, 0.14, pan=0.3 * (m % 3 - 1))
            for i in range(8):
                m = notes[(i * 3) % len(notes)] + 24 + (12 if i % 3 == 0 else 0)
                place(buf, bell(midi(m), 1.8, 0.6), t0 + i * spb / 2, 0.1, pan=-0.7 + 0.2 * i)
            place(buf, bass(midi(root - 12), 4 * spb, 0.8), t0, 0.35)
            if B:
                place(buf, kick(0.5), t0, 0.3); place(buf, kick(0.4), t0 + 2 * spb, 0.25)
            for beat, nm, ln in mel.get(bar % 8, []):
                place(buf, lead(midi(n(nm)), ln * spb * 0.9, 0.6, "tri" if False else "square"), t0 + beat * spb, 0.07)
                place(buf, bell(midi(n(nm) + 12), 1.6, 0.7), t0 + beat * spb, 0.13, pan=0.3)
        elif style == "ruins":
            for m in notes:
                place(buf, strings(midi(m), 4 * spb, 0.6), t0, 0.15, pan=0.3 * (m % 3 - 1))
            place(buf, bass(midi(root - 12), 4 * spb, 0.9), t0, 0.45)
            place(buf, taiko(0.8), t0, 0.4)
            place(buf, taiko(0.45), t0 + 2.5 * spb, 0.25)
            if B:
                place(buf, taiko(0.5), t0 + 1.5 * spb, 0.2)
                place(buf, snare(0.35), t0 + 3 * spb, 0.2)
            for beat, nm, ln in mel.get(bar % 8, []):
                place(buf, flute(midi(n(nm)), ln * spb * 0.95, 0.85), t0 + beat * spb, 0.24, pan=-0.15)
        elif style == "snow":
            for m in notes:
                place(buf, pad(midi(m + 12), 4 * spb, 0.5), t0, 0.16, pan=0.4 * (m % 3 - 1))
            for i in range(4):
                m = notes[i % len(notes)] + 24
                place(buf, harp(midi(m), 1.6, 0.6), t0 + i * spb, 0.15, pan=-0.5 + 0.3 * i)
            place(buf, bass(midi(root - 12), 4 * spb, 0.7), t0, 0.3)
            if bar % 2 == 0:
                place(buf, bell(midi(notes[-1] + 36), 2.4, 0.7), t0 + 1.5 * spb, 0.09, pan=0.5)
            for beat, nm, ln in mel.get(bar % 8, []):
                place(buf, flute(midi(n(nm)), ln * spb, 0.8), t0 + beat * spb, 0.22, pan=0.1)
                if B:
                    place(buf, bell(midi(n(nm) + 12), 2.0, 0.6), t0 + beat * spb, 0.08, pan=-0.3)
        else:  # volcano
            place(buf, bass(midi(root - 12), spb * 0.9, 1.0), t0, 0.5)
            for i in range(8):
                m = root - 12 + (0 if i % 4 != 3 else 7)
                place(buf, bass(midi(m), spb * 0.4, 0.9), t0 + i * spb / 2, 0.38)
            for m in notes:
                place(buf, pad(midi(m + 12), 4 * spb, 0.6), t0, 0.14)
            place(buf, kick(1.0), t0, 0.55); place(buf, kick(0.8), t0 + 2 * spb, 0.5)
            place(buf, taiko(0.9), t0 + 1 * spb, 0.4); place(buf, taiko(0.9), t0 + 3 * spb, 0.4)
            place(buf, snare(0.8), t0 + 1 * spb, 0.3); place(buf, snare(0.9), t0 + 3 * spb, 0.3)
            for i in range(8):
                place(buf, hat(0.6), t0 + i * spb / 2, 0.22, pan=0.4)
            for beat, nm, ln in mel.get(bar % 8, []):
                place(buf, lead(midi(n(nm)), ln * spb * 0.9, 0.85, "square"), t0 + beat * spb, 0.16, pan=-0.1)
                if B:
                    place(buf, lead(midi(n(nm) + 12), ln * spb * 0.9, 0.7, "saw"), t0 + beat * spb, 0.08, pan=0.3)
    buf = compose(style, bpm, 16, chords, fn)
    return reverb(buf, wet[0], wet[1], wet[2], wet[3], wrap=True)


def track_town():
    prog = [("C3", "M"), ("G3", "M"), ("A3", "m"), ("F3", "M"), ("C3", "M"), ("G3", "M"), ("F3", "M"), ("G3", "sus")]
    mel = {0: [(0, "E5", 1), (1, "G5", 1), (2, "E5", 2)], 1: [(0, "D5", 2), (2, "B4", 2)], 2: [(0, "C5", 1), (1, "E5", 1), (2, "A5", 2)],
           3: [(0, "G5", 3), (3, "F5", 1)], 4: [(0, "E5", 1), (1, "G5", 1), (2, "C6", 2)], 5: [(0, "B5", 2), (2, "G5", 2)],
           6: [(0, "A5", 1), (1, "C6", 1), (2, "A5", 2)], 7: [(0, "G5", 4)]}
    return _zone_track(92, prog, mel, "town", (0.3, 1.8, 2.6, 4200))


def track_crystal():
    prog = [("E3", "M"), ("B2", "M"), ("C#3", "m"), ("A2", "M"), ("E3", "M"), ("F#3", "M"), ("C#3", "m"), ("B2", "sus")]
    mel = {0: [(0, "G#5", 1.5), (1.5, "B5", .5), (2, "E6", 2)], 1: [(0, "D#6", 2), (2, "B5", 2)], 2: [(0, "G#5", 1), (1, "C#6", 1), (2, "E6", 2)],
           3: [(0, "C#6", 2), (2, "A5", 2)], 4: [(0, "B5", 1), (1, "E6", 1), (2, "G#6", 2)], 5: [(0, "F#6", 2), (2, "C#6", 2)],
           6: [(0, "E6", 1.5), (1.5, "C#6", .5), (2, "G#5", 2)], 7: [(0, "F#5", 4)]}
    return _zone_track(88, prog, mel, "crystal", (0.4, 2.6, 2.6, 5000))


def track_ruins():
    prog = [("A2", "m"), ("F3", "M"), ("C3", "M"), ("G3", "M"), ("A2", "m"), ("F3", "M"), ("E3", "M"), ("E3", "M")]
    mel = {0: [(0, "A4", 2), (2, "C5", 2)], 1: [(0, "C5", 3), (3, "A4", 1)], 2: [(0, "E5", 2), (2, "G4", 2)], 3: [(0, "B4", 2), (2, "D5", 2)],
           4: [(0, "A4", 1), (1, "C5", 1), (2, "E5", 2)], 5: [(0, "F5", 2), (2, "C5", 2)], 6: [(0, "G#4", 2), (2, "B4", 2)], 7: [(0, "E5", 4)]}
    return _zone_track(70, prog, mel, "ruins", (0.45, 3.0, 2.8, 3000))


def track_snow():
    prog = [("D3", "m"), ("Bb2", "M"), ("F3", "M"), ("C3", "M"), ("D3", "m"), ("Bb2", "M"), ("G3", "m"), ("A2", "M")]
    mel = {0: [(0, "A4", 2), (2, "D5", 2)], 1: [(0, "D5", 2), (2, "F5", 2)], 2: [(0, "C5", 2), (2, "A4", 2)], 3: [(0, "G4", 4)],
           4: [(0, "F5", 2), (2, "A5", 2)], 5: [(0, "G5", 2), (2, "D5", 2)], 6: [(0, "Bb4", 2), (2, "D5", 2)], 7: [(0, "C#5", 4)]}
    return _zone_track(66, prog, mel, "snow", (0.45, 3.2, 2.8, 4500))


def track_volcano():
    prog = [("C3", "m"), ("Ab2", "M"), ("Bb2", "M"), ("G2", "M"), ("C3", "m"), ("Db3", "M"), ("Ab2", "M"), ("G2", "M")]
    mel = {0: [(0, "G4", 1), (1, "C5", 1), (2, "Eb5", 2)], 1: [(0, "Eb5", 1.5), (1.5, "C5", .5), (2, "Ab4", 2)], 2: [(0, "D5", 1), (1, "F5", 1), (2, "Bb5", 2)],
           3: [(0, "B4", 2), (2, "D5", 2)], 4: [(0, "G4", 1), (1, "C5", 1), (2, "G5", 2)], 5: [(0, "F5", 2), (2, "Db5", 2)],
           6: [(0, "Eb5", 1), (1, "C5", 1), (2, "Ab4", 2)], 7: [(0, "D5", 1), (1, "G5", 3)]}
    return _zone_track(118, prog, mel, "volcano", (0.25, 1.6, 2.6, 3800))


# ---------------------------------------------------------------- v1.0 sfx
def fx_levelup():
    x = arp_notes([72, 76, 79, 84, 88, 91], 0.07, 1.1, "square", 0.45)
    b = bell(midi(103), 1.6, .6) * 0.35
    out = np.zeros(max(len(x), int(.4 * SR) + len(b)))
    out[:len(x)] += x
    out[int(.4 * SR):int(.4 * SR) + len(b)] += b
    return out


def fx_quest():
    return arp_notes([79, 86], 0.12, 0.8, "square", 0.5)


def fx_achieve():
    x = arp_notes([67, 72, 76, 79, 84], 0.09, 1.2, "square", 0.45)
    b = bell(midi(96), 2.0, .7) * 0.4
    out = np.zeros(max(len(x), int(.35 * SR) + len(b)))
    out[:len(x)] += x
    out[int(.35 * SR):int(.35 * SR) + len(b)] += b
    return out


def fx_shoot():
    dur = 0.3
    t = t_arr(dur)
    f = 900 - 600 * t / dur
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * 0.3
    x += bp(noise(dur), 1500, 6000) * 0.35
    return x * np.exp(-t / 0.1) * env_adsr(len(t), 0.004, 0.05, 0.5, 0.1)


def fx_warn():
    dur = 0.6
    t = t_arr(dur)
    gate = (np.sin(2 * np.pi * 6 * t) > 0).astype(float)
    x = (osc(165, dur, "saw") * 0.4 + osc(220, dur, "square") * 0.2)
    return lp(x, 900) * gate * env_adsr(len(t), 0.01, 0.05, 0.8, 0.1)


def fx_crit():
    h = fx_hit(True)
    p = bell(midi(96), 0.7, .8) * 0.35
    out = np.zeros(max(len(h), len(p)))
    out[:len(h)] += h
    out[:len(p)] += p
    return out


def fx_zone():
    x = bell(midi(79), 2.2, .6) * 0.5
    y = bell(midi(86), 2.2, .5) * 0.3
    out = np.zeros(len(x) + int(.2 * SR))
    out[:len(x)] += x
    out[int(.2 * SR):int(.2 * SR) + len(y)] += y
    return out


def fx_phase():
    dur = 1.6
    t = t_arr(dur)
    out = np.zeros(int(dur * SR))
    tk = taiko(1.0, 0.9)
    out[:len(tk)] += tk * 1.1
    f = 80 + 400 * (t / dur) ** 2
    x = lp(np.sin(2 * np.pi * np.cumsum(f) / SR) * 0.3 + osc(f * 1.5, dur, "saw") * 0.15, 2500)
    out += x * (t / dur)
    out += hp(noise(dur), 4000) * (t / dur) * 0.1
    return out


def fx_summon():
    dur = 1.2
    t = t_arr(dur)
    f = 200 + 500 * (t / dur)
    x = osc(f, dur, "saw") * 0.2 + osc(f * 1.06, dur, "saw") * 0.2
    x = lp(x, 1800) * np.sin(np.pi * np.clip(t / dur, 0, 1)) ** 0.7
    return x + lp(noise(dur), 2500) * np.sin(np.pi * np.clip(t / dur, 0, 1)) * 0.1


def main():
    tmp = os.path.join(out_dir, "_wav")
    os.makedirs(tmp, exist_ok=True)
    bgm_out = os.path.join(out_dir, "bgm")
    sfx_out = os.path.join(out_dir, "sfx")
    os.makedirs(bgm_out, exist_ok=True)
    os.makedirs(sfx_out, exist_ok=True)

    tracks = {"title": track_title, "field": track_field, "boss": track_boss, "dungeon": track_dungeon,
              "town": track_town, "crystal": track_crystal, "ruins": track_ruins, "snow": track_snow, "volcano": track_volcano}
    only = set(filter(None, os.environ.get("ONLY", "").split(",")))
    for name, fn in tracks.items():
        if only and name not in only:
            continue
        print("BGM", name, flush=True)
        buf = fn()
        buf = normalize(soft_clip(buf, 1.1), 0.8)
        w = os.path.join(tmp, f"bgm_{name}.wav")
        write_wav(w, buf)
        encode(w, os.path.join(bgm_out, f"{name}.mp3"), "112k")
        print("  dur %.1fs" % (buf.shape[1] / SR))

    sfx = {
        "swing1": (lambda: fx_swing(0), 0.0), "swing2": (lambda: fx_swing(1), 0.0), "swing3": (lambda: fx_swing(2, 0.32), 0.0),
        "hit": (lambda: fx_hit(False), 0.0), "hit_heavy": (lambda: fx_hit(True), 0.05),
        "slash_hit": (fx_slash_hit, 0.0), "enemy_die": (fx_enemy_die, 0.05),
        "player_hurt": (fx_player_hurt, 0.0), "boss_slam": (fx_boss_slam, 0.1), "player_down": (fx_player_down, 0.15),
        "dodge": (fx_dodge, 0.0), "step": (fx_step, 0.0),
        "gather": (fx_gather, 0.1), "chest": (fx_chest, 0.12), "coin": (fx_coin, 0.1), "buy": (fx_buy, 0.1),
        "ui_click": (fx_ui_click, 0.0), "panel_open": (fx_panel_open, 0.05), "panel_close": (fx_panel_close, 0.0),
        "error": (fx_error, 0.0), "equip": (fx_equip, 0.05),
        "enhance_start": (fx_enhance_start, 0.05), "enhance_success": (fx_enhance_success, 0.18),
        "enhance_fail": (fx_enhance_fail, 0.12), "protect": (fx_protect, 0.15),
        "evolution": (lambda: fx_evolution(False), 0.2), "evolution_final": (lambda: fx_evolution(True), 0.25),
        "victory": (fx_victory, 0.2), "sword_get": (fx_sword_get, 0.15), "boss_appear": (fx_boss_appear, 0.2),
        "portal": (fx_portal, 0.15), "wave_clear": (fx_wave_clear, 0.1), "dungeon_clear": (fx_dungeon_clear, 0.2),
        "merchant": (fx_merchant, 0.15), "craft": (fx_craft, 0.08), "enchant": (fx_enchant, 0.15),
        "dismantle": (fx_dismantle, 0.05), "heal": (fx_heal, 0.12), "combo": (lambda: arp_notes([79, 84], 0.05, .35, "square", .5), 0.05),
    }
    sfx.update({"levelup": (fx_levelup, 0.15), "quest": (fx_quest, 0.1), "achieve": (fx_achieve, 0.18), "shoot": (fx_shoot, 0.05),
                "warn": (fx_warn, 0.05), "crit": (fx_crit, 0.08), "zone": (fx_zone, 0.2), "phase": (fx_phase, 0.18), "summon": (fx_summon, 0.15)})
    for k in range(10):
        sfx[f"skill{k}"] = ((lambda kk=k: fx_skill(kk)), 0.12)

    for name, (fn, wet) in sfx.items():
        if only and name not in only:
            continue
        st = finish_sfx(fn(), 0.78, 10, wet)
        w = os.path.join(tmp, f"sfx_{name}.wav")
        write_wav(w, st)
        encode(w, os.path.join(sfx_out, f"{name}.mp3"), "80k", mono=False)
    print("SFX", len(sfx))
    import shutil
    shutil.rmtree(tmp)


if __name__ == "__main__":
    main()
