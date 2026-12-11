"""Cuts a spoken tail (e.g. the model reading "pause for two full seconds") off narration clips.

    python3 scripts/trim-tail.py intro website ...   # cut at the last clear pause in the final 4 s
"""
import json, os, sys, wave
import numpy as np

ROOT = os.path.join(os.path.dirname(__file__), "..")
AUDIO = os.path.join(ROOT, "public", "audio")
for sid in sys.argv[1:]:
    path = os.path.join(AUDIO, f"{sid}.wav")
    with wave.open(path) as w:
        sr, params = w.getframerate(), w.getparams()
        x = np.frombuffer(w.readframes(w.getnframes()), dtype="<i2")
    hop = sr // 100
    n = len(x) // hop
    rms = np.sqrt(np.mean((x[: n * hop].astype(float) / 32768).reshape(n, hop) ** 2, axis=1))
    voiced = rms > rms.max() * 0.05
    last = np.flatnonzero(voiced)[-1]
    best, run, start = None, 0, None
    for i in range(max(0, last - 400), last):
        if not voiced[i]:
            run += 1
            if run >= 25:
                best = i - run + 1  # start of a >= 0.25 s silence
        else:
            run = 0
    if best is None:
        print(f"{sid}: no pause found, skipped"); continue
    cut = min(len(x), (best + 12) * hop)
    with wave.open(path, "wb") as w:
        w.setparams(params)
        w.writeframes(x[:cut].tobytes())
    print(f"{sid}: {len(x)/sr:.2f}s -> {cut/sr:.2f}s")
    mpath = os.path.join(AUDIO, "manifest.json")
    m = json.load(open(mpath)); m[sid]["seconds"] = cut / sr; json.dump(m, open(mpath, "w"), indent=2)
