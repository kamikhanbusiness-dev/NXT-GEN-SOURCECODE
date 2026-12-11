"""Synthesises the splash sound effect, the transition whoosh and the music bed.

Everything is generated from scratch (no samples), so there are no licensing concerns.
Run: python3 scripts/generate-sfx.py   (needs numpy)
"""
import os
import wave

import numpy as np

SR = 44100
OUT = os.path.join(os.path.dirname(__file__), "..", "public", "sfx")
rng = np.random.default_rng(7)


def t_axis(seconds):
    return np.arange(int(seconds * SR)) / SR


def lowpass(x, cutoff):
    """One-pole low-pass; cutoff may be an array (per-sample sweep)."""
    cutoff = np.broadcast_to(cutoff, x.shape)
    a = np.exp(-2 * np.pi * cutoff / SR)
    y = np.empty_like(x)
    acc = 0.0
    for i in range(len(x)):
        acc = (1 - a[i]) * x[i] + a[i] * acc
        y[i] = acc
    return y


def highpass(x, cutoff):
    return x - lowpass(x, cutoff)


def env_adsr(n, attack, release, total=None):
    total = total or n / SR
    t = np.arange(n) / SR
    e = np.minimum(1, t / max(attack, 1e-4))
    e *= np.clip((total - t) / max(release, 1e-4), 0, 1)
    return e


def declick(t, length, fade=0.03):
    """Short fade at the end of a clip so it never stops mid-waveform."""
    return np.clip((length - t) / fade, 0, 1)


def bell(freq, seconds, decay):
    """Soft glassy bell: inharmonic partials with exponential decay."""
    t = t_axis(seconds)
    partials = [(1, 1.0), (2.01, 0.45), (3.0, 0.2), (4.23, 0.12), (5.4, 0.06)]
    y = sum(a * np.sin(2 * np.pi * freq * r * t) * np.exp(-t * decay * r ** 0.6) for r, a in partials)
    return y * np.minimum(1, t / 0.004) * declick(t, seconds, 0.2)


def place(buf, clip, at, gain=1.0):
    i = int(at * SR)
    end = min(len(buf), i + len(clip))
    if clip.ndim == 1 and buf.ndim == 2:
        clip = np.stack([clip, clip], axis=1)
    buf[i:end] += gain * clip[: end - i]


def stereo_delay(mono, time, feedback, mix):
    d = int(time * SR)
    left = mono.copy()
    right = np.zeros_like(mono)
    tap = mono.copy()
    for k in range(1, 6):
        tap = np.concatenate([np.zeros(d), tap[:-d]]) * feedback
        if k % 2:
            right += tap
        else:
            left += tap
    return np.stack([mono * (1 - mix) + left * mix, mono * (1 - mix) + right * mix], axis=1)


def write(name, x, peak=0.89):
    x = x / (np.max(np.abs(x)) + 1e-9) * peak
    if x.ndim == 1:
        x = np.stack([x, x], axis=1)
    data = (x * 32767).astype("<i2")
    os.makedirs(OUT, exist_ok=True)
    with wave.open(os.path.join(OUT, name), "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(data.tobytes())
    print(f"wrote {name} ({len(x) / SR:.1f}s)")


# ---------------------------------------------------------------- splash
# Timeline (matches the Splash scene at 30fps):
#   0.00–1.30s  rising whoosh as the logo nodes assemble
#   1.33s       sub impact + bright chime when the logo completes
#   1.80s       shimmer as the wordmark reveals
#   2.80s       soft tick as the tagline lands
def splash():
    dur = 5.0
    out = np.zeros((int(dur * SR), 2))

    # rising whoosh: noise swept up through a low-pass, swelling in
    t = t_axis(1.7)
    noise = rng.standard_normal(len(t))
    sweep = 300 * (18 ** np.minimum(1, t / 1.35))
    swell = np.where(t < 1.33, (t / 1.33) ** 2.2, np.exp(-(t - 1.33) * 14))
    whoosh = lowpass(noise, sweep) * swell
    whoosh = highpass(whoosh, 120)
    place(out, stereo_delay(whoosh, 0.09, 0.3, 0.25), 0.0, 0.55)

    # node "pops" as each satellite appears
    for i, at in enumerate([0.45, 0.58, 0.71, 0.84, 0.97, 1.10]):
        place(out, bell(1318.5 * (1 + 0.06 * i), 0.4, 14), at, 0.10)

    # impact: sub drop + filtered noise burst
    t = t_axis(1.6)
    sub = np.sin(2 * np.pi * (38 + 60 * np.exp(-t * 9)) * t) * np.exp(-t * 3.2)
    burst = lowpass(rng.standard_normal(len(t)), 2500) * np.exp(-t * 18)
    place(out, sub * 0.9 + burst * 0.25, 1.33)

    # chime chord (E major add9) with a stereo tail
    chime = bell(659.25, 3.2, 1.6) + 0.8 * bell(987.77, 3.2, 1.8) + 0.6 * bell(1318.5, 3.2, 2.2) + 0.35 * bell(1479.98, 3.2, 2.6)
    place(out, stereo_delay(chime, 0.19, 0.35, 0.35), 1.33, 0.32)

    # shimmer for the wordmark: fast high arpeggio
    for i, f in enumerate([1975.5, 2637.0, 2959.9, 3951.1]):
        place(out, bell(f, 0.9, 5), 1.8 + i * 0.05, 0.07)

    # tagline tick
    place(out, bell(1760, 0.5, 9), 2.8, 0.09)

    fade = np.clip((dur - t_axis(dur)) / 0.8, 0, 1)
    write("splash.wav", out * fade[:, None])


# ---------------------------------------------------------------- transition whoosh
def whoosh():
    dur = 0.9
    t = t_axis(dur)
    shape = np.sin(np.pi * np.clip(t / 0.8, 0, 1)) ** 2
    sweep = 500 + 5000 * shape
    x = highpass(lowpass(rng.standard_normal(len(t)), sweep), 200) * shape
    pan = np.clip(t / 0.8, 0, 1)
    write("whoosh.wav", np.stack([x * (1 - pan * 0.6), x * (0.4 + pan * 0.6)], axis=1), peak=0.6)


# ---------------------------------------------------------------- music bed
# Calm, bright corporate bed: pad + plucked arpeggio + soft pulse. 100 BPM.
def music(seconds=150):
    bpm = 100
    beat = 60 / bpm
    bar = beat * 4
    n = int(seconds * SR)
    out = np.zeros((n, 2))

    def hz(midi):
        return 440 * 2 ** ((midi - 69) / 12)

    # I – vi – IV – V in E major, 2 bars each
    chords = [
        [52, 59, 63, 66, 68],  # Emaj9
        [49, 56, 59, 63, 64],  # C#m9
        [45, 52, 56, 59, 61],  # Amaj9
        [47, 54, 59, 61, 63],  # Bsus2/add
    ]
    chord_len = bar * 2
    n_chords = int(np.ceil(seconds / chord_len))

    for c in range(n_chords):
        start = c * chord_len
        notes = chords[c % len(chords)]
        # pad: detuned soft voices, slow swell
        length = chord_len + 1.5
        t = t_axis(length)
        env = np.minimum(1, t / 1.2) * np.clip((length - t) / 1.5, 0, 1)
        for k, m in enumerate(notes[1:]):
            for det, side in [(-0.004, 0), (0.004, 1)]:
                f = hz(m + 12) * (1 + det)
                v = np.sin(2 * np.pi * f * t) + 0.18 * np.sin(4 * np.pi * f * t)
                clip = np.zeros((len(t), 2))
                clip[:, side] = v * env * 0.05
                clip[:, 1 - side] = v * env * 0.02
                place(out, clip, start)
        # bass: root, gentle pulse on each beat
        for b in range(8):
            tt = t_axis(beat)
            f = hz(notes[0] - 12)
            v = np.sin(2 * np.pi * f * tt) * np.exp(-tt * 2.5) * np.minimum(1, tt / 0.02) * declick(tt, beat)
            place(out, v, start + b * beat, 0.16)
        # arpeggio: 8th-note plucks, enters after the first 2 chords
        if c >= 2:
            arp = [notes[2] + 12, notes[3] + 12, notes[4] + 12, notes[3] + 12]
            pl = np.zeros(int((chord_len + 2) * SR))
            for s in range(16):
                tt = t_axis(0.6)
                f = hz(arp[s % 4])
                v = (np.sin(2 * np.pi * f * tt) + 0.3 * np.sin(6 * np.pi * f * tt)) * np.exp(-tt * 9) * np.minimum(1, tt / 0.003) * declick(tt, 0.6)
                i = int(s * beat / 2 * SR)
                pl[i : i + len(v)] += v * (0.8 if s % 2 == 0 else 0.55)
            place(out, stereo_delay(pl, beat * 0.75, 0.35, 0.3), start, 0.05)
        # soft kick + hat once the groove is in
        if c >= 4:
            for b in range(8):
                tt = t_axis(0.35)
                kick = np.sin(2 * np.pi * (45 + 90 * np.exp(-tt * 30)) * tt) * np.exp(-tt * 12) * declick(tt, 0.35)
                place(out, kick, start + b * beat, 0.22)
                hat = highpass(rng.standard_normal(int(0.05 * SR)), 7000) * np.exp(-t_axis(0.05) * 90)
                place(out, hat, start + b * beat + beat / 2, 0.03)

    t = t_axis(seconds)
    fade = np.minimum(1, t / 2.0) * np.clip((seconds - t) / 3.0, 0, 1)
    write("music.wav", out * fade[:, None], peak=0.7)


if __name__ == "__main__":
    splash()
    whoosh()
    music()
