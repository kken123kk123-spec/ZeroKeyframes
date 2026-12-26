/** 06 · Data story. The ball lands on a plate, the plate becomes a tower, the tower throws the ball to the next one. */
import config from './config.js';
import {
  FONT, SAFE, SP, SPX, TAU, U, W, H, WIDE, TALL, clamp, cues, fillSq, fit, hop, inkOn, inOut, lerp, measure, mix, move, outCubic, paint, ring, say, seg, smooth, sq, studio, txt,
} from './kit.js';

const D = 15, rows = config.rows.slice(0, 6), N = rows.length, FIRST = 1.5, STEP = N > 5 ? 0.75 : 1, ANSWER = 7.5, HOME = 12.75;
const { room, accent, towers } = config, peak = Math.max(...rows.map((r) => r.value), 1e-9);
const best = Math.max(0, rows.findIndex((r) => r.highlight) >= 0 ? rows.findIndex((r) => r.highlight) : rows.findIndex((r) => r.value === peak));
const landAt = (i) => FIRST + i * STEP, last = landAt(N - 1);
const head = WIDE ? { x: SAFE.l, y: SAFE.t + 70 * U, w: SAFE.w * 0.4, h: 440 * U } : { x: SAFE.l, y: SAFE.t + 56 * U, w: SAFE.w, h: 238 * U };
const plot = WIDE ? { x: W * 0.705, w: SAFE.w * 0.5, base: SAFE.b - 190 * U, k: U * 1.02 } : { x: SAFE.cx, w: SAFE.w, base: SAFE.b - 186 * U, k: U };

const WIDTH = 6.4, pitch = WIDTH / N, HALF = Math.min(0.62, pitch * 0.41), PLATE = 0.1, TOP = WIDE ? 5.6 : TALL ? 5.0 : 3.6; // world height of the tallest tower
const xOf = (i) => (i - (N - 1) / 2) * pitch;
const full = (i) => TOP * rows[i].value / peak;
const grow = (i, t) => clamp(move(t, 0, [landAt(i) + 0.02, 1, SP.crisp], [HOME + (N - 1 - i) * 0.07, 0, SP.apple]), 0, 1.2);
const tall = (i, t) => Math.max(PLATE * 2, full(i) * grow(i, t));
const R = Math.min(0.42, HALF * 0.86);

function ball(t) {
  const seat = (i, tt = t) => [xOf(i), tall(i, tt) + R, 0], home = [xOf(0), PLATE * 2 + R, 0];
  const leap = (a, b, t0, t1, h) => { const p = seg(t, t0, t1); return [lerp(a[0], b[0], p), lerp(a[1], b[1], p) + 4 * h * p * (1 - p), lerp(a[2], b[2], p) + Math.sin(p * Math.PI) * 0.7]; };
  if (t < FIRST) { const b = seg(t, 0.95, FIRST); return [xOf(0), home[1] + (b > 0 ? 4 * 1.7 * b * (1 - b) : hop(t, 0, 0.5, 0.35) + hop(t, 0.5, 0.95, 0.3)), 0]; }
  for (let i = 0; i < N - 1; i++) if (t < landAt(i + 1)) { const go = landAt(i + 1) - STEP * 0.55; return t < go ? seat(i) : leap(seat(i), seat(i + 1), go, landAt(i + 1), 0.9); }
  const go = ANSWER - 0.7; if (t < go) return seat(N - 1);
  if (t < ANSWER) return leap(seat(N - 1), seat(best), go, ANSWER, 1.0);
  if (t < HOME) { const b = (t - ANSWER) % 1, s = seat(best); return [s[0], s[1] + 4 * 0.34 * b * (1 - b) * smooth(HOME, HOME - 0.3, t), 0]; }
  const p = seg(t, HOME, HOME + 1.1), a = seat(best, HOME); return p < 1 ? [lerp(a[0], home[0], inOut(p)), lerp(Math.max(a[1], home[1]), home[1], p) + 4 * 1.0 * p * (1 - p), Math.sin(p * Math.PI) * 1.6] : [home[0], home[1] + hop(t, HOME + 1.1, HOME + 1.5, 0.3), 0];
}
const number = (v) => `${config.prefix || ''}${v.toFixed(config.decimals ?? 0)}${config.unit || ''}`;

export default {
  duration: D, bpm: 120,
  draw(c, t) {
    const hit = smooth(ANSWER + 0.1, ANSWER + 0.8, t), back = smooth(HOME + 0.45, HOME + 1.15, t), on = hit * (1 - back), air = paint(t, room, [{ at: ANSWER, x: xOf(best), z: 0, c: accent }, { at: HOME + 0.35, x: xOf(0), z: 0, c: room }]);
    const b = ball(t), shake = (ring(t, ANSWER, 36, 9) * 6 + ring(t, HOME + 1.1, 36, 9) * 2) * U;
    const F = plot.w / WIDTH * 15.4, cam = { yaw: move(t, -0.2, [FIRST, 0.16, SPX.slow], [ANSWER - 0.6, -0.17, SPX.slow], [HOME, -0.2, SPX.glide]) + 0.03 * Math.sin(t / D * TAU), pitch: move(t, 0.42, [FIRST, 0.24, SPX.glide], [HOME, 0.42, SPX.glide]), dist: 17, target: [0, 0, HALF], F, cx: plot.x, cy: plot.base + shake - (WIDE ? 90 : TALL ? 260 : 150) * U * move(t, 1, [FIRST + 0.4, 0, SPX.glide], [HOME + 0.2, 1, SPX.glide]) };
    const blocks = rows.map((r, i) => { const h = tall(i, t) / 2, dim = i === best ? 0 : on; return { p: [xOf(i), h, 0], s: [HALF, h, HALF], r: 0.12, c: mix(towers[i % towers.length], mix(accent, '#FFFFFF', 0.28), dim * 0.86), gloss: 1 }; });
    const eye = studio(c, { cam, blocks, ball: { p: b, r: R, c: mix(accent, '#FFFFFF', on * 0.96) }, ...air, fogK: 0.95, haze: 0.03, spot: 0.22, mirror: 0.32, mirrorFade: 0.3, sun: [-0.7, 1, 0.75], sunC: [1.12, 1.06, 1.0], sky: [0.46, 0.48, 0.58], soft: 0.06 });
    // name and number stand on the floor in front of each tower, where the ball can never cover them
    const inkA = inkOn(room), inkB = inkOn(accent), ink = on > 0.5 ? inkB : inkA, cell = plot.w / N * 0.84, big = (r) => measure(number(r.value), `800 100px ${FONT.sans}`, -2).w, size = Math.min(50 * U, ...rows.map((r) => cell / big(r) * 100)), names = Math.min(34 * U, ...rows.map((r) => cell / measure(r.label, `700 100px ${FONT.sans}`, -1).w * 100));
    const floorY = Math.max(...rows.map((_, i) => eye.project([xOf(i), 0, HALF])[1]));
    rows.forEach((r, i) => {
      const g = clamp(grow(i, t)), [x] = eye.project([xOf(i), 0, HALF]), half = Math.max(big(r) / 100 * size, measure(r.label, `700 ${names}px ${FONT.sans}`, 0).w) / 2 + 3, lx = clamp(x, SAFE.l + half, SAFE.r - half), y = Math.min(floorY + 48 * U, SAFE.b - 116 * U);
      txt(c, r.label, lx, y, { size: names, weight: 700, track: -0.01, align: 'center', color: ink, alpha: i === best || on < 0.01 ? 1 : 1 - 0.3 * on });
      txt(c, number(r.value * g), lx, y + 54 * U, { size, weight: 800, track: -0.02, align: 'center', color: ink, alpha: smooth(0.02, 0.2, g) * (i === best ? 1 : 1 - 0.3 * on) });
    });
    const o = { max: (WIDE ? 118 : 112) * U, min: 28 * U, weight: 800, track: -0.036, lead: 1.0, lines: WIDE ? 5 : 3 };
    if (t < ANSWER) say(c, config.headline, head, t + 0.7, { ...o, step: 0.02, color: inkA, out: ANSWER - 0.45 + 0.7 });
    if (t > ANSWER && t < HOME + 0.6) say(c, config.takeaway, head, t - ANSWER - 0.38, { ...o, color: inkB, out: HOME - ANSWER - 0.38 });
    if (t > D - 0.7) say(c, config.headline, head, t - D + 0.7, { ...o, step: 0.02, color: inkA });
    const edge = Math.min(1, Math.abs(t - ANSWER - 0.45) * 5, Math.abs(t - HOME - 0.8) * 5), L = fit(config.source, plot.w, 40 * U, { max: 29 * U, min: 12 * U, weight: 600, track: 0, lines: 1 });
    txt(c, config.kicker, SAFE.l, SAFE.t + 28 * U, { size: Math.min(30 * U, SAFE.w / measure(config.kicker, `700 100px ${FONT.sans}`).w * 100), weight: 700, color: ink, alpha: edge }); txt(c, config.source, plot.x - plot.w / 2 + (WIDE ? 10 * U : 0), SAFE.b - 12 * U, { size: L.size, weight: 600, color: ink, alpha: edge });
  },
  events: () => cues({ duration: D, seed: 66, sections: [
    { t: 0, style: 'ambient', root: 55, name: 'question' }, { t: FIRST, style: 'pulse', root: 55, name: 'towers' }, { t: 5.5, style: 'build', root: 49, name: 'suspense' }, { t: ANSWER, style: 'drop', root: 55, name: 'answer' }, { t: HOME, style: 'ambient', root: 55, name: 'home' },
  ] }, (add) => {
    add(0.5, 'tap', 0.4, { pan: -0.4 }); add(0.95, 'pop', 0.4, { pan: -0.4 });
    rows.forEach((r, i) => { const at = landAt(i), pan = N > 1 ? lerp(-0.5, 0.5, i / (N - 1)) : 0; add(at, 'thud', 0.85, { p: 0.95 + i * 0.05, pan }); add(at + 0.02, 'fill', 0.5, { dur: 0.4, p: 0.8 + 0.6 * r.value / peak, pan }); add(at + 0.3, 'cap', 0.55, { p: 0.9 + i * 0.07, pan }); if (i < N - 1) add(at + STEP * 0.45, 'pop', 0.4, { p: 0.9 + i * 0.08, pan }); add(HOME + (N - 1 - i) * 0.07 + 0.2, 'flap', 0.4, { p: 1.1 - i * 0.04, pan }); });
    add(ANSWER - 1.4, 'riser', 0.4, { dur: 1.4 }); add(ANSWER, 'slam', 1); add(ANSWER, 'sub', 0.9); add(ANSWER, 'flood', 0.7, { dur: 1.1 }); add(ANSWER + 0.02, 'glass', 0.6);
    add(HOME, 'whoosh', 0.45, { dur: 1 }); add(HOME + 1.1, 'land', 0.6, { pan: -0.4 }); add(HOME + 0.4, 'flood', 0.5, { dur: 1 });
  }),
};
