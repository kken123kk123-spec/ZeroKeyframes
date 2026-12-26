/** 03 · Dark stage. The only lamp in the room is the ball. Every landing sends a wave of light through the pillars. */
import config from './config.js';
import {
  SAFE, SP, SPX, TAU, U, W, H, WIDE, TALL, clamp, cues, glow, hop, inOut, lens, lerp, mix, mod, move, outCubic, ring, say, seg, smooth, studio, txt,
} from './kit.js';

const D = 15, LAND = 2, LEN = 2.5; // the spark lands, then one line every five beats
const lines = [0, 1, 2].map((i) => config.lines[i % config.lines.length]), FIN = LAND + LEN * 3, HOME = 13.4;
const { spark, room, stage: stone } = config;
const head = WIDE ? { x: SAFE.l, y: SAFE.t + 74 * U, w: SAFE.w * 0.46, h: 380 * U } : { x: SAFE.l, y: SAFE.t + 54 * U, w: SAFE.w, h: 270 * U };
const view = WIDE ? { x: W * 0.68, y: H * 0.56, k: U * 1.12 } : { x: SAFE.cx + 14 * U, y: lerp(head.y + head.h, SAFE.b, 0.54), k: U * (TALL ? 1.24 : 1.06) };

// ── a ring of pillars around a round stage ──
const COLS = 4, ROWS = 3, GAP = 1.5;
const pillars = Array.from({ length: COLS * ROWS }, (_, i) => { const cx = i % COLS - 1.5, cz = Math.floor(i / COLS) - 1; return { x: cx * GAP, z: cz * GAP, i }; });
const spots = [5, 10, 9, 5]; // the pillars the ball lands on
const lands = [LAND, LAND + LEN, LAND + LEN * 2, FIN]; const at = (k) => pillars[spots[k]];
const order = pillars.map((p) => Math.hypot(p.x, p.z));
function height(p, t) {
  const rest = 0.24, stair = 0.3 + (3.0 - order[p.i]) * 0.72 + (p.i % 2) * 0.12;
  let h = rest; 
  lands.forEach((s, k) => { const d = Math.hypot(p.x - at(k).x, p.z - at(k).z), q = t - s - d * 0.09; if (q > 0) h += Math.exp(-q * 2.1) * Math.sin(Math.min(q * 5.2, 40)) * (0.86 - d * 0.1) * smooth(HOME + 0.2, HOME - 0.4, t); });
  // each line keeps the pillars busy in its own way: a travelling wave, a staircase that turns, then a dancing meter
  const live = (k) => smooth(lands[k] + 0.35, lands[k] + 0.9, t) * smooth(lands[k + 1] + 0.1, lands[k + 1] - 0.35, t);
  h += live(0) * (0.42 + 0.42 * Math.sin((t - lands[0]) * TAU / 1.25 - p.x * 1.1 - p.z * 0.7));
  const turn = (t - lands[1]) * 1.2; h += live(1) * Math.max(0, 0.75 + (p.x * Math.cos(turn) + p.z * Math.sin(turn)) * 0.3);
  h += live(2) * (0.25 + 0.95 * Math.abs(Math.sin((t - lands[2]) * TAU / 2 * (1 + (p.i * 5 % 3) * 0.5) + p.i * 1.7)));
  for (let b = LAND + 1; b < HOME; b += 0.5) { const q = t - b; if (q > 0 && q < 1.2) h += 0.13 * Math.exp(-q * 6) * Math.min(1, q * 16) * (1 + Math.sin(p.i * 2.4 + b * 3)); }
  const build = move(t, 0, [FIN - 0.1 + order[p.i] * 0.07, 1, SPX.bounce], [HOME - 0.35 + (3 - order[p.i]) * 0.05, 0, SP.apple]);
  return Math.max(0.12, lerp(h, stair, clamp(build, 0, 1.2)));
}
const topOf = (k, t) => height(at(k), t) * 2;
function ball(t) {
  const r = 0.4, seat = (k, tt) => { const p = at(k); return [p.x, topOf(k, tt) + r, p.z]; }, sky = [0, 7.2, 0.4];
  const leap = (a, b, t0, t1, h) => { const p = seg(t, t0, t1); return [lerp(a[0], b[0], p), lerp(a[1], b[1], p) + 4 * h * p * (1 - p), lerp(a[2], b[2], p)]; };
  if (t < LAND) { const p = seg(t, 1.35, LAND), hang = [0, 2.6 + 0.12 * Math.sin(t * TAU / 2), 0.4]; return t < 1.35 ? hang : [lerp(0, at(0).x, p), lerp(hang[1], seat(0, t)[1], p * p), lerp(0.4, at(0).z, p)]; }
  for (let k = 1; k < 4; k++) if (t < lands[k]) { const go = lands[k] - 0.6; return t < go ? [at(k - 1).x, seat(k - 1, t)[1] + hop(t, lands[k - 1], lands[k - 1] + 0.42, 0.5), at(k - 1).z] : leap(seat(k - 1, t), k === 3 ? [0, 0, 0].map((_, i) => [0, crown(t) + r, 0][i]) : seat(k, t), go, lands[k], 1.7); }
  const top = [0, crown(t) + r + 0.5 * outCubic(seg(t, FIN, FIN + 0.5)) + 0.1 * Math.sin((t - FIN) * TAU / 2) * smooth(FIN, FIN + 0.5, t), 0], back = inOut(seg(t, HOME - 0.5, D));
  return [0, lerp(top[1], 2.6, back), lerp(0, 0.4, back)];
}
const crown = (t) => Math.max(height(pillars[5], t), height(pillars[6], t)) * 2;
/** Colour of the light at this moment. Each landing hands it to the next line. */
function lamp(t) { let c = spark; lines.forEach((l, k) => { c = mix(c, l.light, smooth(lands[k] - 0.02, lands[k] + 0.12, t)); }); return mix(c, spark, smooth(FIN - 0.02, FIN + 0.12, t)); }

export default {
  duration: D, bpm: 120,
  draw(c, t) {
    const L = lamp(t), b = ball(t), breath = 1 + 0.08 * Math.sin(t * TAU / 2), power = move(t, 1.05, [LAND - 0.03, 2.1, SPX.whip], [LAND + 0.25, 1.35, SP.gentle], [FIN - 0.03, 2.9, SPX.whip], [FIN + 0.4, 2.1, SP.gentle], [HOME, 1.05, SPX.glide]) * breath;
    const floods = lands.map((s, k) => { const q = t - s; return { x: k === 3 ? 0 : at(k).x, z: k === 3 ? 0 : at(k).z, r: q > 0 ? 34 * outCubic(q / 1.5) : 0, c: k === 3 ? mix(stone, spark, 0.55 * smooth(HOME + 0.6, HOME - 0.3, t)) : mix(stone, lines[k].light, 0.42), edge: 1.6 }; });
    const bow = smooth(HOME - 0.2, HOME + 0.9, t); const shake = lands.reduce((s, l) => s + ring(t, l, 36, 9), 0) * 5 * U;
    const cam = { yaw: move(t, -0.5, [LAND, -0.28, SPX.slow], [lands[1], 0.12, SPX.slow], [lands[2], 0.46, SPX.slow], [FIN, 0.62, SPX.slow], [HOME, -0.5, SPX.glide]) + 0.04 * Math.sin(t / D * TAU),
      pitch: move(t, 0.42, [LAND, 0.52, SPX.glide], [FIN - 0.5, 0.26, SPX.glide], [HOME, 0.42, SPX.glide]), dist: move(t, 12.6, [LAND - 0.5, 11.8, SPX.glide], [FIN, 13.4, SPX.glide], [HOME, 12.6, SPX.glide]), target: [0, move(t, 1.15, [LAND, 0.8, SPX.glide], [FIN - 0.4, 1.75, SPX.glide], [HOME, 1.15, SPX.glide]), 0], F: 1560 * view.k, cx: view.x, cy: view.y + shake };
    const fog = mix(room, L, 0.10 + 0.07 * clamp(power - 1));
    const p = studio(c, {
      cam, ball: { p: b, r: 0.4, c: mix(L, '#FFFFFF', 0.3), glow: mix(L, '#FFFFFF', 0.12), glowK: 1.5 * power },
      blocks: pillars.map((q) => { const h = height(q, t); let heat = 0; lands.forEach((s, k) => { const d = Math.hypot(q.x - at(k).x, q.z - at(k).z), z = t - s - d * 0.09; if (z > 0) heat += Math.exp(-z * 2.6) * Math.min(1, z * 14); });
        return { p: [q.x, h, q.z], s: [0.62, h, 0.62], r: 0.12, c: mix(stone, '#3A3148', (q.i % 3) * 0.3), gloss: 1.5, glow: L, glowK: 0.42 * heat + 0.02 }; }),
      floor: stone, fog, fogK: 1, haze: 0.055, spot: 1.4, mirror: 0.75, mirrorFade: 0.16, floods: floods.map((f) => ({ ...f, c: mix(f.c, stone, bow) })),
      sun: [-0.5, 1, 0.5], sunC: [0.10, 0.10, 0.15], sky: [0.05, 0.05, 0.085], key: mix(L, '#FFFFFF', 0.35).map((v) => v / 255 * 0.8), fill: [0.25, 0.28, 0.6], envGain: 0.75, env: 0.4 + t / D * TAU,
    });
    const [sx, sy, k] = p.project(b); glow(c, sx, sy, k * 4.6, L, 0.42 * clamp(power / 2, 0.3, 1.2)); glow(c, sx, sy, k * 1.5, mix(L, '#FFFFFF', 0.5), 0.45);
    const dust = 26; for (let i = 0; i < dust; i++) { const a = i * 2.4, r = 1.1 + (i * 37 % 17) / 5, y = mod(i * 0.37 + t / D * (1 + i % 3) * 4.2, 4.2), [x, yy, kk] = p.project([Math.cos(a + t / D * TAU) * r, y, Math.sin(a + t / D * TAU) * r]), near = 1 / (1 + Math.hypot(Math.cos(a) * r - b[0], y - b[1], Math.sin(a) * r - b[2]) ** 2 * 0.35); glow(c, x, yy, kk * 0.06, mix(L, '#FFFFFF', 0.5), 0.9 * near * Math.sin(y / 4.2 * Math.PI)); }
    const o = { max: (WIDE ? 132 : 126) * U, min: 30 * U, weight: 800, track: -0.036, lead: 1.0, lines: 3, color: '#FFF6EC' };
    if (t < LAND + 0.3) say(c, config.opening, head, t + 0.7, { ...o, step: 0.03, out: LAND - 0.3 + 0.7 });
    lines.forEach((l, i) => { const s = lands[i]; if (t > s && t < s + LEN) say(c, l.text, head, t - s - 0.12, { ...o, out: LEN - 0.5 }); });
    if (t > FIN && t < HOME + 0.9) say(c, config.finale, head, t - FIN - 0.1, { ...o, out: HOME - FIN - 0.1 });
    if (t > D - 0.7) say(c, config.opening, head, t - D + 0.7, { ...o, step: 0.03 });
    txt(c, config.brand, SAFE.l, SAFE.t + 28 * U, { size: 30 * U, weight: 700, track: -0.01, color: '#FFF6EC' });
  },
  events: () => cues({ duration: D, seed: 33, sections: [
    { t: 0, style: 'ambient', root: 41.2, name: 'dark' }, { t: LAND, style: 'pulse', root: 41.2, name: 'lines' }, { t: lands[2], style: 'build', root: 36.71, name: 'rise' }, { t: FIN, style: 'drop', root: 41.2, name: 'finale' }, { t: HOME, style: 'ambient', root: 41.2, name: 'dark again' },
  ] }, (add) => {
    add(0.6, 'riser', 0.35, { dur: 1.4 });
    lands.forEach((s, k) => { add(s, k % 3 ? 'land' : 'slam', k % 3 ? 0.95 : 1); add(s, 'sub', 0.8); add(s, 'thud', 0.7, { p: 1.1 }); add(s, 'glass', 0.5, { p: 0.8 + k * 0.12 }); for (let i = 0; i < 6; i++) add(s + 0.1 + i * 0.06, 'cap', 0.45 - i * 0.05, { p: 1.1 - i * 0.05, pan: (i - 2.5) / 5 }); if (k) add(s - 0.6, 'whoosh', 0.5, { dur: 0.55, pan: at(k - 1).x / 4, to: at(k).x / 4 }); });
    add(FIN - 1.5, 'riser', 0.4, { dur: 1.5 }); add(HOME - 0.4, 'whoosh', 0.4, { dur: 1.1 });
  }),
};
