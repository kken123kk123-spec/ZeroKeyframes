/**
 * ZeroKeyframes Deterministic Clock & Math Utilities
 * Every animation value MUST be a pure function of time `t` (in seconds).
 */

export function clamp(v, min = 0, max = 1) {
  return v < min ? min : v > max ? max : v;
}

export function lerp(a, b, p) {
  return a + (b - a) * p;
}

export function remap(v, inMin, inMax, outMin = 0, outMax = 1, shouldClamp = true) {
  if (inMax === inMin) return outMax;
  const raw = (v - inMin) / (inMax - inMin);
  const p = shouldClamp ? clamp(raw, 0, 1) : raw;
  return lerp(outMin, outMax, p);
}

export function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

export function easeOutCubic(p) {
  const x = clamp(p, 0, 1);
  return 1 - Math.pow(1 - x, 3);
}

export function easeInOutCubic(p) {
  const x = clamp(p, 0, 1);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

export function easeOutQuint(p) {
  const x = clamp(p, 0, 1);
  return 1 - Math.pow(1 - x, 5);
}

export function easeOutExpo(p) {
  const x = clamp(p, 0, 1);
  return x >= 1 ? 1 : 1 - Math.pow(2, -10 * x);
}

export function beatToSec(beat, bpm = 120) {
  return (beat * 60) / bpm;
}

export function secToBeat(sec, bpm = 120) {
  return (sec * bpm) / 60;
}

export function segmentProgress(t, startSec, endSec, ease = (x) => x) {
  if (t <= startSec) return 0;
  if (t >= endSec) return 1;
  return ease(clamp((t - startSec) / (endSec - startSec), 0, 1));
}

export function createClock({ duration = 15, fps = 60, bpm = 120 } = {}) {
  const beatDuration = 60 / bpm;
  const barDuration = beatDuration * 4;
  return {
    duration,
    fps,
    bpm,
    beatDuration,
    barDuration,
    totalFrames: Math.round(duration * fps),
    beat: (b) => b * beatDuration,
    bar: (n) => n * barDuration,
    beatAt: (t) => t / beatDuration,
    barProgress: (t) => ((t % barDuration) + barDuration) % barDuration / barDuration,
    beatPulse: (t, decay = 8) => {
      const local = ((t % beatDuration) + beatDuration) % beatDuration;
      return Math.exp(-local * decay);
    },
  };
}

/** Deterministic PRNG (Mulberry32) — never use unseeded Math.random() in seek(t). */
export function mulberry32(seed = 1337) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function seededShuffle(items, seed = 1337) {
  const arr = [...items];
  const rand = mulberry32(seed);
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}
