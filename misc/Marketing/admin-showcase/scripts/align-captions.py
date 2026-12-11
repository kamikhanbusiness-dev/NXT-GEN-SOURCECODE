"""Times subtitle cues to the narration audio.

Splits each scene's narration into short cues at punctuation, spreads them across the
spoken part of the clip by character count, then snaps every cue boundary to the nearest
real pause in the voice. Writes public/audio/captions.json (seconds from clip start).

Run after `npm run tts`:  python3 scripts/align-captions.py
"""
import json
import os
import re
import sys
import wave

import numpy as np

ROOT = os.path.join(os.path.dirname(__file__), "..")
AUDIO = os.path.join(ROOT, "public", "audio")
WIN = 0.01  # 10ms analysis frames
MIN_PAUSE = 0.12
MAX_WORDS = 7
SNAP = 0.7  # max seconds a boundary may move to reach a pause


def load(path):
    with wave.open(path) as w:
        sr = w.getframerate()
        x = np.frombuffer(w.readframes(w.getnframes()), dtype="<i2").astype(float)
        if w.getnchannels() == 2:
            x = x.reshape(-1, 2).mean(axis=1)
    return x / 32768, sr


def speech_profile(x, sr):
    hop = int(sr * WIN)
    frames = len(x) // hop
    rms = np.sqrt(np.mean(x[: frames * hop].reshape(frames, hop) ** 2, axis=1))
    voiced = rms > max(rms.max() * 0.06, 1e-4)
    idx = np.flatnonzero(voiced)
    start, end = idx[0] * WIN, (idx[-1] + 1) * WIN
    # pauses: runs of unvoiced frames inside the speech span
    pauses = []
    run = None
    for i in range(idx[0], idx[-1] + 1):
        if not voiced[i]:
            run = run if run is not None else i
        elif run is not None:
            if (i - run) * WIN >= MIN_PAUSE:
                pauses.append(((run + i) / 2) * WIN)
            run = None
    return start, end, pauses


def cues_for(text):
    """Pack clauses into cues of at most MAX_WORDS, never crossing a sentence end."""
    out = []
    for sentence in re.split(r"(?<=[.!?:])\s+", text.strip()):
        cur = []
        for clause in re.findall(r"[^,;]+[,;]?", sentence):
            words = clause.split()
            if not words:
                continue
            if len(words) > MAX_WORDS:
                if cur:
                    out.append(" ".join(cur))
                    cur = []
                n = -(-len(words) // MAX_WORDS)  # balanced split
                size = -(-len(words) // n)
                out += [" ".join(words[i : i + size]) for i in range(0, len(words), size)]
            elif len(cur) + len(words) <= MAX_WORDS:
                cur += words
            else:
                out.append(" ".join(cur))
                cur = words
        if cur:
            out.append(" ".join(cur))
    return out


def align(text, start, end, pauses):
    cues = cues_for(text)
    total = sum(len(c) for c in cues)
    bounds = [start]
    acc = 0
    used = set()
    for c in cues[:-1]:
        acc += len(c)
        guess = start + (end - start) * acc / total
        near = [p for p in pauses if abs(p - guess) <= SNAP and p not in used and p > bounds[-1] + 0.4]
        b = min(near, key=lambda p: abs(p - guess)) if near else guess
        used.add(b)
        bounds.append(b)
    bounds.append(end)
    return [
        {"text": c, "start": round(bounds[i], 3), "end": round(bounds[i + 1], 3)}
        for i, c in enumerate(cues)
    ]


def main():
    # Optional args: <script json> <audio dir>, relative to the project (used by the reels).
    global AUDIO
    script = os.path.join(ROOT, sys.argv[1]) if len(sys.argv) > 1 else os.path.join(ROOT, "src", "narration.json")
    if len(sys.argv) > 2:
        AUDIO = os.path.join(ROOT, sys.argv[2])
    scenes = json.load(open(script))
    out = {}
    for s in scenes:
        path = os.path.join(AUDIO, f"{s['id']}.wav")
        if s.get("silent") or not os.path.exists(path):
            continue
        x, sr = load(path)
        start, end, pauses = speech_profile(x, sr)
        out[s["id"]] = align(s["text"], start, end, pauses)
        print(f"{s['id']}: {len(out[s['id']])} cues, {len(pauses)} pauses")
    json.dump(out, open(os.path.join(AUDIO, "captions.json"), "w"), indent=2)


if __name__ == "__main__":
    main()
