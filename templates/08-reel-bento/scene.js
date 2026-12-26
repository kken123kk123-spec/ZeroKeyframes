/** 08 · Showreel. Six tiles with live pictures on top. A landing opens a world: the camera dives and the room takes its colour. */
import config from './config.js';
import {
  FONT, SAFE, SP, SPX, TAU, U, W, H, WIDE, TALL, bezier, clamp, cover, css, cues, disc, fillSq, fitWord, glow, hash, hop, inkOn, inOut, lerp, mix, mod, move, off, outCubic, paint, picture, ring, say, seg, smooth, sq, stroke, studio, txt,
} from './kit.js';

const D = 15, tiles = Array.from({ length: 6 }, (_, i) => config.tiles[i % config.tiles.length]), LEN = 1.5, LAND = tiles.map((_, i) => 2 + i * LEN), FIN = 2 + 6 * LEN, HOME = 13.5;
const { room } = config, cols = WIDE ? 3 : 2, GAP = 2.24, HALF = 1.0;
const place = (i) => [(i % cols - (cols - 1) / 2) * GAP, 0, (Math.floor(i / cols) - (6 / cols - 1) / 2) * GAP];
const tour = [0, 3, 4, 1, 2, 5].map((k) => (WIDE ? [0, 1, 2, 5, 4, 3][[0, 3, 4, 1, 2, 5].indexOf(k)] : k)); // never the neighbour you expect
const when = (i) => LAND[tour.indexOf(i)];
const head = WIDE ? { x: SAFE.l, y: SAFE.t + 74 * U, w: SAFE.w * 0.42, h: 420 * U } : { x: SAFE.l, y: SAFE.t + 54 * U, w: SAFE.w, h: 250 * U };
const view = WIDE ? { x: W * 0.72, y: H * 0.52 } : { x: SAFE.cx + 16 * U, y: lerp(head.y + head.h, SAFE.b, TALL ? 0.5 : 0.54) + 10 * U };

// ── live pictures, one per tile, drawn in a 100 × 100 box ──
const ART = {
  glass(g, k, t) { [[24, 30, 25], [70, 66, 33], [70, 20, 13]].forEach(([x, y, r], i) => { const a = t * TAU / 3 + i * 2, X = x + 5 * Math.cos(a), Y = y + 5 * Math.sin(a), q = g.createRadialGradient(X - r * 0.35, Y - r * 0.4, r * 0.1, X, Y, r); q.addColorStop(0, '#FFFFFF'); q.addColorStop(0.35, rgbaOf(k.fg, 0.55)); q.addColorStop(0.85, rgbaOf(k.fg, 0.14)); q.addColorStop(1, rgbaOf(k.fg, 0.8)); disc(g, X, Y, r, q); }); fillSq(g, 14, 76, 72, 13, 6.5, rgbaOf('#FFFFFF', 0.45)); disc(g, 22 + 56 * (0.5 - 0.5 * Math.cos(t * TAU / 3)), 82.5, 8, '#FFFFFF'); },
  type(g, k, t) { const h = [0, 1, 2].map((i) => 1 + 0.75 * Math.sin(t * TAU / 1.5 + i * 2.1)), s = h.reduce((a, b) => a + b + 0, 0); let y = 7; ['MOVE', 'MOVE', 'MOVE'].forEach((w, i) => { const v = 82 * h[i] / s; g.fillStyle = i === 1 ? k.accent : k.fg; if (v > 5) fitWord(g, w, 7, y + v, 86, v, 900, (c, l) => c.fillText(w, l, 0)); y += v + 2; }); },
  stage(g, k, t) { for (let i = 0; i < 5; i++) { const h = 16 + 26 * Math.abs(Math.sin(t * TAU / 1.5 + i * 1.1)), x = 10 + i * 17; const q = g.createLinearGradient(0, 88 - h, 0, 88); q.addColorStop(0, k.fg); q.addColorStop(1, k.accent); fillSq(g, x, 88 - h, 13, h, 3, q); } glow(g, 50, 30 + 4 * Math.sin(t * TAU / 1.5), 42, k.fg, 0.75); disc(g, 50, 30 + 4 * Math.sin(t * TAU / 1.5), 10, '#FFF3DD'); },
  line(g, k, t) { const pts = [...bezier([0, 78], [30, 78], [40, 74], [50, 70], 14), ...bezier([50, 70], [22, 50], [12, 22], [32, 18], 18).slice(1), ...bezier([32, 18], [44, 16], [49, 26], [50, 33], 12).slice(1), ...bezier([50, 33], [51, 26], [56, 16], [68, 18], 12).slice(1), ...bezier([68, 18], [88, 22], [78, 50], [50, 70], 18).slice(1), ...bezier([50, 70], [62, 78], [74, 78], [100, 78], 14).slice(1)]; g.fillStyle = k.accent; g.beginPath(); pts.slice(14, 75).forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x + 3, y + 3)); g.fill(); g.lineWidth = 5; g.lineCap = g.lineJoin = 'round'; g.strokeStyle = k.fg; const e = stroke(g, pts, 0.12 + 0.88 * (0.5 - 0.5 * Math.cos(t * TAU / 3))); disc(g, e[0], e[1], 6, k.fg); },
  bars(g, k, t) { ['#FFFFFF', '#FFC53D', k.accent, '#C8FF2E'].forEach((c, i) => { const h = 20 + 13 * i + 9 * Math.sin(t * TAU / 1.5 + i); fillSq(g, 12 + i * 20, 86 - h, 16, h, 4, c); }); disc(g, 80, 86 - 59 - 9 * Math.sin(t * TAU / 1.5 + 3) - 8 - 9 * Math.abs(Math.sin(t * TAU / 1)), 7, config.ball); },
  paper(g, k, t) { disc(g, 62, 38 + 5 * Math.sin(t * TAU / 3), 20, '#FFFDF6'); disc(g, 62, 38 + 5 * Math.sin(t * TAU / 3), 18, k.accent); ['#F9E3C0', '#5FB39B', '#0F4A3E'].forEach((c, i) => { const f = (dy) => { g.beginPath(); g.moveTo(0, 100); for (let x = 0; x <= 100; x += 4) g.lineTo(x, 56 + i * 13 + dy + 7 * Math.sin(x / 100 * TAU * (0.7 + i * 0.2) + i * 2 + 0.5 * Math.sin(t * TAU / 3))); g.lineTo(100, 100); g.fill(); }; g.fillStyle = '#FFFDF6'; f(-1.8); g.fillStyle = c; f(0); }); },
};
const rgbaOf = (h, a) => { const n = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)); return `rgba(${n},${a})`; };
function screens(t) {
  const n = 3, s = 360, e = off('screens', n * s, n * s), g = e.c;
  tiles.forEach((k, i) => { g.save(); g.translate(i % n * s, Math.floor(i / n) * s); g.beginPath(); g.rect(0, 0, s, s); g.clip(); g.fillStyle = k.bg; g.fillRect(0, 0, s, s);
    if (k.im) cover(g, k.im, 0, 0, s, s, 1.08 + 0.05 * Math.sin(t * TAU / 7.5), 0.5, 0.5); else { g.scale(s / 100, s / 100); (ART[k.art] || ART.glass)(g, k, t); } g.restore(); });
  return { cv: e.cv, n };
}

const THICK = 0.3, R = 0.4;
/** Which tiles step aside for a visit. Behind the chosen one: always, its name is there. Portrait also clears the sides, so one tile owns the shot. */
const aside = (x, z, [kx, , kz]) => z < kz - 0.5 || (WIDE ? x < kx - 0.5 && z < kz + 0.5 : z > kz + GAP * 1.5 || (Math.abs(x - kx) > 0.5 && (z > kz + 0.5 || kz < GAP * 0.5)));
function tile(i, t) {
  const [x, , z] = place(i), w = when(i), up = move(t, 0, [w - 0.02, 1, SPX.bounce], [w + LEN - 0.42, 0, SP.apple]), d = Math.hypot(x, z);
  const party = hop(t, FIN + d * 0.06, FIN + d * 0.06 + 0.5, 1.1) + [1, 1.5, 2].reduce((s, b) => s + hop(t, FIN + b + (i % 2) * 0.0, FIN + b + 0.34, i % 2 === (b * 2) % 2 ? 0.34 : 0.12), 0);
  const sink = move(t, 0, ...tour.map((k, n) => [LAND[n] - 0.42, aside(x, z, place(k)) ? 1 : 0, SP.apple]), [FIN - 0.5, 0, SPX.bounce]); // the chosen tile and one neighbour stay, the rest make room
  const near = tour.reduce((s, k, n) => { const q = place(k), dd = Math.hypot(q[0] - x, q[2] - z); return s + (k === i ? 0 : hop(t, LAND[n] + dd * 0.05, LAND[n] + dd * 0.05 + 0.3, 0.26 / (1 + dd * 0.2))); }, 0);
  const press = t > w ? -0.14 * Math.exp(-(t - w) * 10) * Math.min(1, (t - w) * 18) : 0;
  const half = HALF * (1 + up * 0.05) * (1 - 0.66 * smooth(0.1, 0.86, clamp(sink))); // it folds in as it drops, so no large face crosses the floor in one frame
  return { p: [x, THICK + up * 0.34 + party + near * (1 - sink) + press - sink * (THICK * 2 + 0.06), z], s: [half, THICK, half], r: 0.2, c: tiles[i].accent, top: i, gloss: 1, yaw: 0.05 * up * Math.sin((t - w) * 3) + 0.0 };
}
function ball(t) {
  const lift = (i, tt) => { const b = tile(i, tt); return [b.p[0] + 0.62, b.p[1] + THICK + R, b.p[2] - 0.62]; }, start = [WIDE ? 0 : 0, R, 0], leap = (a, b, t0, t1, h) => { const p = seg(t, t0, t1); return [lerp(a[0], b[0], p), lerp(a[1], b[1], p) + 4 * h * p * (1 - p), lerp(a[2], b[2], p)]; };
  const idle = (tt) => [start[0], 0.5 + R + 4 * 0.75 * mod(tt * 2, 2) / 2 * (1 - mod(tt * 2, 2) / 2), start[2]];
  if (t < LAND[0]) { const go = 1.0; return t < go ? idle(t) : leap(idle(go), lift(tour[0], t), go, LAND[0], 2.4); }
  for (let n = 0; n < 6; n++) { const end = n < 5 ? LAND[n + 1] : FIN; if (t < end) { const go = end - 0.55; return t < go ? (() => { const q = lift(tour[n], t); q[1] += hop(t, LAND[n], LAND[n] + 0.4, 0.55) + hop(t, LAND[n] + 0.5, LAND[n] + 0.86, 0.3); return q; })() : leap(lift(tour[n], t), n < 5 ? lift(tour[n + 1], t) : idle(0), go, end, 1.9); } }
  return idle(t - FIN);
}

export default {
  duration: D, bpm: 120, widths: true,
  async load() { for (const k of tiles) if (k.photo) k.im = await picture(k.photo); },
  draw(c, t) {
    const washes = [...tour.map((i, n) => ({ at: LAND[n], x: place(i)[0], z: place(i)[2], c: tiles[i].bg })), { at: FIN, x: 0, z: 0, c: room }], air = paint(t, room, washes);
    const wideShot = { d: WIDE ? 12.4 : TALL ? 14.6 : 15.2, p: 0.98, y: -0.16 }, go = (n) => LAND[n] - 0.5, shake = [...LAND, FIN].reduce((s, l) => s + ring(t, l, 38, 10), 0) * 5 * U;
    const px = move(t, 0, ...tour.map((i, n) => [go(n), place(i)[0], SP.apple]), [FIN - 0.5, 0, SP.apple]), pz = move(t, 0, ...tour.map((i, n) => [go(n), place(i)[2], SP.apple]), [FIN - 0.5, 0, SP.apple]);
    const cam = { yaw: move(t, wideShot.y, ...tour.map((_, n) => [go(n), n % 2 ? -0.42 : 0.38, SP.gentle]), [FIN - 0.4, wideShot.y, SPX.glide]) + 0.05 * Math.sin(t / D * TAU), pitch: move(t, wideShot.p, ...tour.map((_, n) => [go(n), 0.78 + (n % 3) * 0.08, SP.gentle]), [FIN - 0.4, wideShot.p, SPX.glide]),
      dist: move(t, wideShot.d, [go(0), 9.6, SP.apple], [FIN - 0.5, wideShot.d, SP.gentle]), roll: 0, target: [px, 0.3, pz], F: 1750 * U * (TALL ? 1.1 : 1), cx: view.x, cy: view.y + shake };
    studio(c, { cam, ...air, blocks: tiles.map((_, i) => tile(i, t)), tops: screens(t), print: 0.72, ball: { p: ball(t), r: R, c: config.ball }, fogK: 0.95, haze: 0.03, spot: 0.2, mirror: 0.12, sun: [-0.55, 1, 0.45], sunC: [1.12, 1.05, 0.96], sky: [0.44, 0.46, 0.54], soft: 0.08 });
    const o = { max: (WIDE ? 150 : 142) * U, min: 30 * U, weight: 800, track: -0.038, lead: 0.98, lines: 3 }, ink = inkOn(room);
    if (t < LAND[0]) say(c, config.hook, head, t + 0.7, { ...o, step: 0.03, color: ink, out: LAND[0] - 0.3 + 0.7 });
    tour.forEach((i, n) => { const s = LAND[n]; if (t > s && t < s + LEN) say(c, tiles[i].name, head, t - s - 0.26, { ...o, max: o.max * 1.12, step: 0.03, color: inkOn(tiles[i].bg), out: LEN - 0.5 }); });
    if (t > FIN && t < D - 0.6) say(c, config.finale, head, t - FIN - 0.36, { ...o, color: ink, out: D - 0.95 - FIN - 0.36 });
    if (t > D - 0.7) say(c, config.hook, head, t - D + 0.7, { ...o, step: 0.03, color: ink });
    const marks = [[-2, room], ...tour.map((i, n) => [LAND[n], tiles[i].bg]), [FIN, room]]; let m = 0; marks.forEach(([s], k) => { if (t > s + 0.4) m = k; }); const next = marks[m + 1]?.[0] ?? 99;
    txt(c, config.brand, SAFE.l, SAFE.t + 28 * U, { size: 30 * U, weight: 700, track: -0.01, color: inkOn(marks[m][1]), alpha: smooth(marks[m][0] + 0.4, marks[m][0] + 0.55, t) * (1 - smooth(next + 0.1, next + 0.3, t)) });
  },
  events: () => cues({ duration: D, seed: 88, sections: [
    { t: 0, style: 'ambient', root: 55, name: 'hook' }, { t: 2, style: 'drop', root: 55, name: 'worlds' }, { t: 6.5, style: 'build', root: 49, name: 'faster' }, { t: 8, style: 'drop', root: 55, name: 'worlds again' }, { t: FIN, style: 'pulse', root: 55, name: 'finale' },
  ] }, (add) => {
    [0, 1].forEach((b) => add(b, 'pop', 0.4)); add(1, 'whoosh', 0.45, { dur: 1 });
    const voice = { glass: 'glass', type: 'stamp', stage: 'hit', line: 'marker', bars: 'cap', paper: 'rip' };
    tour.forEach((i, n) => { const s = LAND[n], pan = place(i)[0] / 5; add(s, n % 3 ? 'thud' : 'slam', 0.95, { pan: pan * 0.5 }); add(s, 'sub', 0.6); add(s, 'flood', 0.55, { dur: 1, pan, to: 0 }); add(s + 0.04, voice[tiles[i].art] || 'glass', 0.65, { pan, ...(tiles[i].art === 'line' || tiles[i].art === 'paper' ? { dur: 0.35 } : {}) }); add(s + 0.4, 'tap', 0.4, { pan }); add(s + LEN - 0.5, 'whoosh', 0.45, { dur: 0.48, pan, to: -pan }); });
    add(FIN, 'slam', 1); add(FIN, 'sub', 0.8); add(FIN, 'flood', 0.6, { dur: 1.1 }); for (let i = 0; i < 6; i++) add(FIN + 0.5 + i * 0.05, 'cap', 0.45, { p: 0.85 + i * 0.07, pan: (i - 2.5) / 5 }); [1, 1.5, 2].forEach((b, k) => add(FIN + b, 'pop', 0.5, { p: 0.95 + k * 0.1 })); add(D - 0.95, 'liquid', 0.35, { dur: 0.6 });
  }),
};
