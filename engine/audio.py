"""Procedural stereo sound for ZeroKeyframes. Python 3.9+, NumPy 1.20+ and FFmpeg.

Pass --events events.json --out out [--duration SEC --bpm BPM --seed INT].
A bare array of cues (window.ZK.events()) or this object is accepted:

    {"duration": 8, "bpm": 120, "seed": 20,
     "sections": [{"t": 0, "name": "intro", "style": "ambient", "root": 110},
                  {"t": 4, "name": "reveal", "style": "drop", "gain": 0.85}],
     "events": [{"t": 2.1, "type": "click", "g": 0.6, "p": 1.2},
                {"t": 3.45, "type": "whoosh", "dur": 0.55, "pan": -1, "to": 1}]}

Times and durations are seconds. Use g/gain for linear level, p/pitch for
frequency ratio, dur/duration for length, and pan/to in [-1,1] for stereo
movement. Set soft:true for a felt-like attack. A {"type":"mark","t":0,
"n":"intro"} cue starts a section and restarts the beat grid. Use gain to set
a section's level. Legacy marks with g:0 still play their musical bed.
Styles: ambient, pulse, build, drop, break. Section controls include drums
(boolean), gain, and root (Hz). Set score:false to master only the effects.
The 48 kHz mix in audio.wav targets -14 LUFS. The effects stem in sfx-only.wav
keeps the same gain. Both outputs stay at or below -1 dBTP. An isolated
short effect may be too sparse to master alone. In that case leave the
score enabled and use its effects stem. Sub-400 ms loops are measured on
repeat to satisfy the EBU R128 integration window.
"""
import argparse
import json
import math
import os
from pathlib import Path
import re
import shutil
import subprocess
import tempfile
import wave

try:
    import numpy as np
except ImportError:
    raise SystemExit("Audio synthesis requires NumPy. Install with python3 -m pip install numpy")

SR = 48000
BLOCK = 4 * SR
TAU = 2 * np.pi
# Separate resonances and decays give even rapid typing audible articulation.
KEYS = {
    #          Hz   decay/s  noise mix
    "key":   (255,   88,     .26), "type":  (310, 115, .15),
    "space": (172,   55,     .22), "enter": (142,  38, .35),
    "cap":   (187,   41,     .32), "click": (451, 180, .43),
    "tick":  (1310, 320,     .30), "tap":   (265,  70, .13),
    "latch": (635,  110,     .37), "flap":  (178,  51, .27),
}
HITS = {
    #          Hz  body decay/s  transient
    "sub":    (41,   3.8, .10), "thud":  (69, 17, .26),
    "kick":   (51,  13.0, .32), "slam":  (57, 12, .62),
    "stamp":  (92,  19.0, .51), "hit":   (79, 11, .49),
    "land":   (95,  15.0, .64),
}
SWEEPS = {
    #              start Hz   end Hz    time
    "whoosh":      ( 290,      2500,    .60),
    "riser":       ( 240,      4200,    .65),
    "liquid":      ( 280,      1200,    .58),
    "fill":        ( 440,      1840,    .72),
    "trace":       ( 900,      3100,    .43),
    "slide":       (1850,       920,    .35),
    "flood":       (1200,       350,    .51),
    "pen":         (1400,      2700,    .35),
    "marker":      (2200,      1050,    .31),
    "rip":         (1100,      3200,    .26),
    "paper":       ( 780,      3200,    .42),
}
RESONANT = {"pop": .16, "glass": 1.8, "coil": .7, "ripple": .65}
ALIASES = {"impact": "hit", "drop": "slam", "bass": "sub", "swish": "whoosh",
           "chime": "glass", "ding": "glass", "typewriter": "type", "snap": "latch"}
STYLES = ("ambient", "pulse", "build", "drop", "break")


def number(value, field, low, high):
    if type(value) not in (float, int) or not low <= value <= high:
        raise ValueError(f"{field} must be a number in [{low}, {high}]")
    return value


def parse_sheet(args):
    doc = json.loads(args.events.read_text(encoding="utf-8-sig"))
    if isinstance(doc, list):
        doc = {"events": doc}
    if not isinstance(doc, dict) or not (doc.keys() & {"events", "sections"}):
        raise ValueError("Expected a cue array or object with events or sections")
    events = doc.get("events", [])
    sections = doc.get("sections", [])
    if not isinstance(events, list) or not isinstance(sections, list):
        raise ValueError("events and sections must be arrays")

    def option(key, default, lo, hi):
        override = getattr(args, key)
        return number(doc.get(key, default) if override is None else override, key, lo, hi)

    # The PCM data chunk in a conventional RIFF WAV is limited to 4 GiB.
    duration = option("duration", 15, .01, (2**32 - 44) // (4 * SR))
    bpm = option("bpm", 120, 20, 400)
    seed = option("seed", 20, 0, 2**32 - 1)
    score = doc.get("score", True)
    if type(seed) is not int or type(score) is not bool:
        raise ValueError("seed must be an integer and score must be a boolean")

    cues, marks = [], []
    for i, e in enumerate(events + sections):
        label = f"events[{i}]" if i < len(events) else f"sections[{i - len(events)}]"
        if not isinstance(e, dict):
            raise ValueError(f"{label} must be an object")
        t = number(e.get("t", e.get("time", e.get("start"))), f"{label}.t", 0, duration)
        kind = e.get("type") if i < len(events) else "mark"
        if kind in ("mark", "section"):
            if t == duration:  # Optional end marker, no downbeat.
                continue
            gain = number(e.get("gain", 1), f"{label}.gain", 0, 8)
            style = e.get("style")
            if style is not None and style not in STYLES:
                raise ValueError(f"{label}.style must be one of {', '.join(STYLES)}")
            if "drums" in e and type(e["drums"]) is not bool:
                raise ValueError(f"{label}.drums must be a boolean")
            if "root" in e:
                number(e["root"], f"{label}.root (Hz)", 25, 440)
            marks.append(dict(e, t=t, gain=gain))
            continue

        if t == duration:
            raise ValueError(f"{label}.t must be earlier than the end of the film")
        if not isinstance(kind, str):
            raise ValueError(f"{label}.type must be a string")
        kind = ALIASES.get(kind, kind)
        if kind not in KEYS and kind not in HITS and kind not in SWEEPS and kind not in RESONANT:
            raise ValueError(f"Unsupported cue type {kind!r} in {label}")
        g = number(e.get("g", e.get("gain", 1)), f"{label}.g", 0, 8)
        p = number(e.get("p", e.get("pitch", 1)), f"{label}.p", .25, 4)
        pan = number(e.get("pan", 0), f"{label}.pan", -1, 1)
        to = number(e.get("to", pan), f"{label}.to", -1, 1)
        dur = e.get("dur", e.get("duration"))
        if dur is not None:
            number(dur, f"{label}.dur", .001, 60)
        soft = e.get("soft", False)
        if soft not in (0, 1):
            raise ValueError(f"{label}.soft must be a boolean or 0/1")
        cues.append((t, kind, g, p, dur, pan, to, soft))

    marks.sort(key=lambda m: m["t"])
    if not marks or marks[0]["t"] > 0:
        marks.insert(0, {"t": 0, "name": "pulse", "gain": 1})
    if any(a["t"] == b["t"] for a, b in zip(marks, marks[1:])):
        raise ValueError("Each musical section must have a unique start time")
    return duration, bpm, seed, sorted(cues, key=lambda cue: cue[0]), marks if score else []


def samples(duration):
    return np.arange(round(SR * duration)) / SR


def oscillator(freq):
    """Integrate instantaneous frequency, including pitch sweeps."""
    return np.sin(TAU / SR * np.cumsum(freq))


def fade(x, attack=.0006, release=.008):
    for view, seconds in ((x, attack), (x[::-1], release)):
        n = min(len(x), round(seconds * SR))
        view[:n] *= np.sin(np.linspace(0, np.pi / 2, n)) ** 2
    return x


def noise_band(rng, count, center):
    # Difference of two smooth noise curves whose knot spacing sets bandwidth.
    def smooth(rate):
        k = np.arange(count) * min(SR, rate) / SR
        n = math.ceil(k[-1]) + 1
        return np.interp(k, np.arange(n), rng.standard_normal(n))
    x = smooth(center * 3.2)
    delay = max(1, round(SR / (2 * center)))
    return (x - np.roll(x, delay)) * .7


def effect(rng, kind, pitch, duration):
    if kind in KEYS:
        hz, decay, texture = KEYS[kind]
        t = samples(duration or max(.055, 8 / decay))
        f = hz * pitch * rng.uniform(.94, 1.06)
        strike = noise_band(rng, len(t), min(f * 10, 6000)) * np.exp(-t * decay * 2.2)
        if kind in ("key", "space", "cap", "click", "enter", "type"):
            delay = round(SR * rng.uniform(.032, .046))
            strike[delay:] += .35 * strike[:-delay]
        body = np.sin(TAU * f * t) + .35 * np.sin(TAU * f * 2.43 * t) * np.exp(-t * 80)
        return fade(texture * strike + .31 * body * np.exp(-t * decay), .00035)
    if kind in HITS:
        hz, decay, snap = HITS[kind]
        t = samples(duration or 6 / decay)
        phase = TAU / SR * np.cumsum(pitch * (hz + 127 * np.exp(-t * 48)))
        if kind == "land":
            # Dense keycap impact with a short splinter of broadband noise.
            modes = ((382, .39, 22), (594, .29, 30), (877, .21, 39), (1317, .19, 54))
            wood = sum(a * np.sin(TAU * pitch * f * t) * np.exp(-t * d) for f, a, d in modes)
            click = noise_band(rng, len(t), 1350) * np.exp(-t * 53)
            return fade(wood + .25 * click + .12 * np.sin(phase) * np.exp(-t * decay))
        # A narrower midrange knock and harmonics carry the hit on small speakers.
        body = np.tanh(1.2 * np.sin(phase)) + .23 * np.sin(3 * phase)
        knock = np.sin(TAU * 346 * pitch * t) + .48 * np.sin(TAU * 743 * pitch * t)
        edge = noise_band(rng, len(t), 1900) * np.exp(-t * 100)
        return fade(.51 * body * np.exp(-t * decay) +
                    snap * (.68 * knock * np.exp(-t * 37) + .39 * edge))
    if kind in SWEEPS:
        low, high, default = SWEEPS[kind]
        t = samples(duration or default)
        q = np.linspace(0, 1, len(t))
        # A constant-power crossfade through a bank of noise bands.
        x = np.zeros_like(t)
        for u in np.linspace(0, 1, 5):
            center = low * (high / low) ** u * pitch
            x += noise_band(rng, len(t), center) * np.exp(-18 * (q - u) ** 2)
        x *= .073
        envelope = np.sin(np.pi * q) ** 1.4
        if kind == "riser":
            envelope = q ** 2
            x += .16 * oscillator(pitch * (84 + q ** 2 * 284))
        elif kind in ("trace", "fill", "liquid", "flood"):
            fm = 95 * np.sin(TAU * 6 * t) if kind == "liquid" else 0
            x += .18 * oscillator(pitch * (170 + 264 * q ** 1.55 + fm))
            if kind == "flood":
                envelope = (1 - q) ** 2
        elif kind in ("paper", "rip", "marker", "pen"):
            rate = {"paper": 37, "rip": 86, "marker": 13, "pen": 21}[kind]
            x *= .7 + .55 * np.sin(TAU * rate * t + np.sin(30 * t))
            if kind == "paper":
                x += (rng.random(len(t)) < .004) * rng.standard_normal(len(t)) * .22
        return fade(x * envelope, .003, .013)

    t = samples(duration or RESONANT[kind])
    if kind == "glass":
        x = sum(a * np.sin(TAU * pitch * 493.88 * f * t) * np.exp(-k * t)
                for f, a, k in ((1, .19, 3), (1.006, .11, 4), (2.54, .079, 8), (4.32, .04, 14)))
    elif kind == "coil":
        x = .3 * oscillator(pitch * (180 + 63 * np.sin(43 * t) * np.exp(-3 * t))) * np.exp(-7 * t)
    elif kind == "pop":
        x = .38 * oscillator(pitch * (610 - 400 * np.exp(-42 * t))) * np.exp(-28 * t)
    else:  # ripple: a wave of progressively quieter switch releases
        x = np.zeros_like(t)
        for offset in (rng.random(32) * len(t)).astype(int):
            click = effect(rng, "key", pitch, None)[:len(t) - offset]
            x[offset:offset + len(click)] += click * .34 * (1 - offset / len(t))
    return fade(x, .002, .018)


def place(track, t, x, gain, pan=0, to=None):
    """Circular addition also handles a tail longer than an entire short loop."""
    angle = (1 + (pan if to is None or to == pan else np.linspace(pan, to, len(x)))) * np.pi / 4
    i = round(t * SR) % len(track)
    for channel, side in enumerate((np.cos(angle), np.sin(angle))):
        y = x * (gain * math.sqrt(2)) * side
        start = i
        while len(y):
            n = min(len(y), len(track) - start)
            track[start:start + n, channel] += y[:n]
            y, start = y[n:], 0


def style_for(section, i):
    name = str(section.get("name", section.get("n", ""))).lower()
    if section.get("style"):
        return section["style"]
    if name in STYLES:
        return name
    if name in ("open", "intro", "outro", "lock", "fold"):
        return "ambient"
    return ("pulse", "build", "break", "pulse", "drop")[i % 5]


def score_section(track, section, index, end, bpm, rng):
    """Each section has its own downbeat. Schedule from absolute time to avoid drift."""
    start = section["t"]
    dur = end - start
    style = style_for(section, index)
    gain = section["gain"]
    root = section.get("root", (82.407, 110, 65.406, 97.999)[index % 4])
    drums = section.get("drums", style in ("pulse", "build", "drop"))
    beat = 60 / bpm
    intensity = {"ambient": .25, "break": .36, "pulse": .6, "build": .78, "drop": 1}[style]
    # Overlap the releases. Chunked synthesis keeps long pads out of the heap.
    tail = min(.18, dur / 3)
    count = round((dur + tail) * SR)
    for a in range(0, count, BLOCK):
        t = np.arange(a, min(a + BLOCK, count)) / SR
        attack = np.minimum(t / min(.12, dur / 2), 1)
        release = np.clip((dur + tail - t) / tail, 0, 1)
        level = (.44 + .56 * t / dur) if style == "build" else 1.0
        beat_time = t % beat
        pump = 1
        if drums:
            pump -= .46 * (1 - np.exp(-350 * beat_time)) * np.exp(-14 * beat_time) * (1 - beat_time / beat)
        env = gain * .094 * np.sin(attack * release * np.pi / 2) ** 2 * level * pump
        for pan in (-.43, .43):
            phase = TAU * root * t * (1 + pan * .002)
            pad = .57 * np.sin(phase) + .46 * np.sin(1.5 * phase) + .32 * np.sin(2.25 * phase)
            pad += intensity * (.21 * np.sin(3 * phase) + .13 * np.sin(4.5 * phase))
            place(track, start + a / SR, pad * env, 1, pan)

    if style == "ambient" and not drums:
        return
    for k in range(math.ceil(dur * 4 / beat)):
        t = start + k * beat / 4
        if round(t * SR) >= round(end * SR):
            break
        drive = (t - start) / dur if style == "build" else intensity
        level = gain * (.38 + .62 * drive)
        if style != "ambient" and k % 8 in (0, 3, 6):
            p = samples(min(.72, beat))
            phase = TAU * root * 3 * (1, 1.5, 2, 1.125)[(k // 3) % 4] * p
            mallet = np.sin(phase) + .22 * np.sin(phase * 3.86) * np.exp(-p * 20)
            place(track, t, fade(mallet * np.exp(-p * 10), .002), .11 * level, .33 * (-1) ** k)
        if not drums:
            continue
        if k % 4 == 0:
            place(track, t, effect(rng, "kick", 1, None), .72 * level)
        if k % 8 == 4:
            p = samples(.22)
            snare = .68 * noise_band(rng, len(p), 1900) + .55 * np.sin(TAU * 183 * p)
            place(track, t, fade(snare * np.exp(-p * 21)), .25 * level, -.11)
        if k % 4 == 2 or (drive > .8 and k % 2):
            p = samples(.08)
            hat = noise_band(rng, len(p), 7900) * np.exp(-p * 98)
            place(track, t, fade(hat), level * (.073 if k % 4 == 2 else .038), .28 * (-1) ** k)
        if style == "drop" and k % 4 == 2:
            p = samples(.45 * beat)
            bass = np.tanh(1.7 * np.sin(TAU * root * p))
            place(track, t, fade(bass, .004, .035), .15 * level)


def measure(path, frames):
    """Read back the final WAV. Repeat sub-400ms loops for the EBU gate."""
    ffmpeg = os.environ.get("FFMPEG_PATH") or os.environ.get("FFMPEG") or "ffmpeg"
    repeat = ["-stream_loop", str(math.ceil(SR / frames) - 1)] if frames < .4 * SR else []
    proc = subprocess.run([ffmpeg, "-hide_banner", "-nostats", "-nostdin", *repeat, "-i", str(path),
                           "-af", "loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json",
                           "-f", "null", "-"],
                          capture_output=True, encoding="utf-8", errors="replace")
    match = re.search(r'\{\s*"input_i"[^{}]+\}', proc.stderr)
    if proc.returncode or not match:
        raise ValueError(f"FFmpeg loudnorm measurement failed: {proc.stderr[-650:]}")
    meter = json.loads(match[0])
    return float(meter["input_i"]), float(meter["input_tp"])


def level_envelope(track, gain, ceiling):
    """Linked stereo limiter with circular lookahead and a 60 ms release.

    Gain is computed at 1 ms resolution. Smoothing sits inside the lookahead
    window so linear interpolation never uncovers an over-ceiling sample.
    """
    hop = SR // 1000
    peaks = np.empty(math.ceil(len(track) / hop), dtype=np.float32)
    for a in range(0, len(track), BLOCK):
        chunk = np.abs(track[a:a + BLOCK]).max(axis=1)
        peaks[a // hop:math.ceil((a + len(chunk)) / hop)] = np.maximum.reduceat(
            chunk, np.arange(0, len(chunk), hop))
    window = np.maximum.reduce([np.roll(peaks, k) for k in range(-4, 5)])
    target = np.minimum(gain, ceiling / np.maximum(window, 1e-9))
    held = target.copy()
    for k in range(1, 61):
        past = np.roll(target, k)
        held = np.minimum(held, past + (gain - past) * (k / 60))
    return np.convolve(np.pad(held, 2, mode="wrap"), np.ones(5) / 5, mode="valid")


def write_wav(path, track, gain, ceiling):
    env = level_envelope(track, gain, ceiling)
    hop = SR // 1000
    with wave.open(str(path), "wb") as wav:
        wav.setparams((2, 2, SR, len(track), "NONE", "PCM"))
        for a in range(0, len(track), BLOCK):
            b = min(a + BLOCK, len(track))
            x = np.arange(a, b + hop, hop)
            x[-1] = b
            levels = env[(x % len(track)) // hop]
            g = np.interp(np.arange(a, b), x, levels)
            y = track[a:b] * g[:, None]
            wav.writeframesraw(np.clip(np.rint(y * 32767), -32767, 32767).astype("<i2").tobytes())


def master(path, track, stem_gain=None):
    # Preserve natural tails across the seam. Smooth any high-frequency step
    # straddling the edit over just 0.5 ms on each side.
    midpoint = (track[-1] + track[0]) * .5
    for edge in (track[:24], track[:-25:-1]):
        edge += (midpoint - edge[0]) * np.linspace(1, 0, len(edge))[:, None]

    gain = stem_gain if stem_gain is not None else 1.0
    ceiling_db = -1.55
    for attempt in range(10):
        write_wav(path, track, gain, 10 ** (ceiling_db / 20))
        loudness, peak = measure(path, len(track))
        if peak <= -1.1 and (stem_gain is not None or abs(loudness + 14) <= (.2 if attempt >= 7 else .08)):
            return gain, loudness if math.isfinite(loudness) else None, peak if math.isfinite(peak) else None
        if not math.isfinite(peak) or (stem_gain is None and not math.isfinite(loudness)):
            raise ValueError("The mix is silent. Add audible events or enable the score.")
        if peak > -1.1:
            ceiling_db -= peak + 1.3
        if stem_gain is None:
            gain *= 10 ** ((-14 - loudness) / 20)
    raise ValueError(f"Could not master {path.name} ({loudness} LUFS, {peak} dBTP). "
                     "Add a musical bed or reduce transient peaks.")


def render(args):
    duration, bpm, seed, cues, sections = parse_sheet(args)
    n = round(SR * duration)
    out = args.out.resolve()
    out.mkdir(parents=True, exist_ok=True)
    # Keep only the two tracks on disk. All processing except the 1 kHz limiter
    # envelope scales with block size or voice length, even for long films.
    with tempfile.TemporaryDirectory(dir=out, prefix=".zk-audio-") as tmp:
        mix_path, stem_path = Path(tmp) / "audio.wav", Path(tmp) / "sfx-only.wav"
        with tempfile.TemporaryFile(dir=tmp) as f1, tempfile.TemporaryFile(dir=tmp) as f2:
            sfx, mix = (np.memmap(f, dtype="<f4", mode="w+", shape=(n, 2)) for f in (f1, f2))
            for t, kind, gain, pitch, dur, pan, to, soft in cues:
                # A cue's noise is stable even when another cue is inserted.
                rng = np.random.default_rng([seed, round(t * SR), *kind.encode()])
                voice = effect(rng, kind, pitch, dur)
                if soft:
                    voice = np.convolve(voice, np.hanning(23) / 11, mode="same")
                place(sfx, t, voice, gain, pan, to)
            # Independent stream keeps the drum performance stable when effects change.
            music_rng = np.random.default_rng([seed, 1])
            for i, section in enumerate(sections):
                end = sections[i + 1]["t"] if i + 1 < len(sections) else duration
                score_section(mix, section, i, end, bpm, music_rng)
            for a in range(0, n, BLOCK):
                mix[a:a + BLOCK] += sfx[a:a + BLOCK]
            gain, lufs, peak = master(mix_path, mix)
            if sections:
                _, sfx_lufs, sfx_peak = master(stem_path, sfx, gain)
            else:
                # Even if overshoot forced a lower limiter ceiling, preserve the exact samples.
                shutil.copyfile(mix_path, stem_path)
                sfx_lufs, sfx_peak = lufs, peak
            del sfx, mix
        mix_path.replace(out / mix_path.name)
        stem_path.replace(out / stem_path.name)
    return dict(output=str(out / mix_path.name), sfx=str(out / stem_path.name),
                duration=n / SR, sampleRate=SR, bpm=bpm, seed=seed, events=len(cues),
                sections=len(sections), gain=round(gain, 6), mix_lufs=lufs, mix_tp=peak,
                sfx_lufs=sfx_lufs, sfx_tp=sfx_peak)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.epilog = "Cue types\n" + "\n".join(
        "  " + " ".join(group) for group in (KEYS, HITS, SWEEPS, RESONANT, ALIASES))
    parser.add_argument("--events", type=Path, required=True, help="Path to the film's JSON cue sheet")
    parser.add_argument("--out", type=Path, default=Path("out"), help="Output directory (default ./out)")
    parser.add_argument("--duration", type=float, help="Override duration in seconds (default 15)")
    parser.add_argument("--bpm", type=float, help="Override tempo in beats per minute (default 120)")
    parser.add_argument("--seed", type=int, help="Override the random seed (default 20)")
    try:
        print(json.dumps(render(parser.parse_args()), allow_nan=False))
    except (ValueError, OSError, OverflowError) as error:
        parser.error(str(error))
