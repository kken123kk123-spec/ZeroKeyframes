/** 05 · Product hero. One object on a plinth. Each landing floods the room and lets the product prove one thing by moving. */
import config from './config.js';
import {
  SAFE, SP, SPX, TAU, U, W, H, WIDE, TALL, clamp, cues, glass, glow, hop, inkOn, inOut, lerp, mix, mod, move, off, outCubic, paint, picture, pointer, press, ring, say, seg, smooth, studio, txt,
} from './kit.js';

const D = 15, LAND = [2.5, 5, 7.5, 10], TAP = 12, HOME = 12.75, shots = [0, 1, 2].map((i) => config.highlights[i % config.highlights.length]);
const { room, accent, body, trim } = config; let photo = null;
const head = WIDE ? { x: SAFE.l, y: SAFE.t + 74 * U, w: SAFE.w * 0.45, h: 400 * U } : { x: SAFE.l, y: SAFE.t + 56 * U, w: SAFE.w, h: 262 * U };
const view = WIDE ? { x: W * 0.73, y: SAFE.b - 90 * U, k: U * 1.06 } : { x: SAFE.cx + 20 * U, y: SAFE.b - (TALL ? 200 : 92) * U, k: U * (TALL ? 1.24 : 1.06) };

// ── the speaker: a foot, seven ribs, a cap, and the ball that rests in it ──
const RIBS = 7, RH = 0.17, GAP = 0.055, PL = 0.42, FOOT = 0.09, W0 = 1.02;
const R = 0.5, moving = (k, t) => { const a = LAND[k], b = LAND[k + 1]; return smooth(a + 0.1, a + 0.5, t) * smooth(b - 0.15, b - 0.6, t); };
const amount = (kind, t) => shots.reduce((s, h, k) => s + (h.motion === kind ? moving(k, t) : 0), 0);
const since = (kind, t) => { let v = 0; shots.forEach((h, k) => { if (h.motion === kind && t > LAND[k]) v = t - LAND[k]; }); return v; };
function parts(t) {
  const fl = amount('float', t), pu = amount('pulse', t), ch = amount('charge', t), out = [], yaw = 0.36 + 0.42 * Math.sin(t / D * TAU) + fl * 0.5 * Math.sin(since('float', t) * 1.6);
  const squash = LAND.concat(HOME + 0.75).reduce((s, l) => s + (t > l ? Math.min(1, (t - l) * 16) * Math.exp(-(t - l) * 7) * Math.cos((t - l) * 19) : 0), 0);
  let y = PL * 2 + fl * ((WIDE || TALL ? 0.85 : 0.34) + 0.12 * Math.sin(since('float', t) * TAU / 2)); const y0 = y; // 3:4 and 1:1 have less air under the headline
  if (!photo) out.push({ p: [0, y + FOOT, 0], s: [0.8, FOOT, 0.8], r: 0.08, c: trim, yaw, gloss: 1.6 }); y += FOOT * 2 + 0.02;
  for (let i = 0; i < RIBS; i++) {
    const open = fl * ((WIDE || TALL ? 0.10 : 0.08) + 0.05 * Math.sin(since('float', t) * TAU / 1 - i * 0.7)), beat = mod(t, 0.5), wave = pu * Math.exp(-beat * 5.5) * Math.min(1, beat * 14) * (0.75 + 0.5 * Math.sin(i * 1.3 + Math.floor(t * 2) * 2.1));
    const lit = ch * smooth(0.25 + i * 0.2, 0.34 + i * 0.2, since('charge', t)), w = W0 * (1 + 0.11 * wave) - 0.05 * Math.abs(i - 3) * 0.5, h = RH * (1 - 0.16 * squash * (1 - i / 14));
    if (!photo) out.push({ p: [0, y + h, 0], s: [w, h, w], r: 0.16, c: mix(body, accent, lit * 0.35), yaw: yaw + fl * (i - 3) * 0.10, gloss: 1.1, glow: accent, glowK: lit * 0.75 }); y += h * 2 + GAP * (1 - 0.4 * squash) + open;
  }
  if (!photo) out.push({ p: [0, y + 0.07, 0], s: [0.84, 0.07, 0.84], r: 0.07, c: trim, yaw: yaw + fl * 0.5, gloss: 1.6 });
  return { list: out, top: y + 0.14, y0, squash };
}
function plinths(tone, t) {
  const bump = LAND.reduce((s, l) => s + ring(t, l, 24, 8), 0) * 0.06, col = mix(tone, '#FFFFFF', 0.28), q = [[0, 0, 1.62, PL + bump * 0.4], [-2.15, -1.15, 0.86, 0.86], [2.05, -0.75, 0.7, 0.2], [1.35, 1.75, 0.36, 0.13]];
  return q.map(([x, z, w, h], i) => { const v = Math.max(0.05, h + (i ? 0.16 * Math.sin(t / D * TAU * 2 + i * 2) * (i < 3 ? 1 : 0.2) : 0)); return { p: [x, v, z], s: [w, v, w], r: 0.12, c: i === 1 ? mix(tone, '#FFFFFF', 0.12) : col, yaw: i * 0.35, gloss: 0.7 }; });
}
/** The ball leaves the cap, paints the floor and comes home, once per highlight. */
function ball(t, top) {
  const seat = [0, top + R * 0.52, 0], drop = [[-1.9, 2.0], [2.35, 1.55], [-0.4, 2.7], [1.2, 2.45], [-1.2, 2.4]];
  const all = [...LAND, HOME + 0.75];
  for (let k = 0; k < 5; k++) {
    const a = all[k] - 0.62, b = all[k], d = all[k] + 0.75, [x, z] = drop[k];
    if (t >= a && t < b) { const p = seg(t, a, b); return [x * p, lerp(seat[1], R, p) + 4 * 1.0 * p * (1 - p), z * p]; }
    if (t >= b && t < d) { const p = seg(t, b, d); return [lerp(x, 0, p), lerp(R, seat[1], p) + 4 * 1.55 * p * (1 - p), lerp(z, 0, p)]; }
  }
  return seat;
}
function standIn(c, eye, q, t) { // your own product, standing on the plinth
  const [x, y, k] = eye.project([0, q.y0, 0.2]), h = 3.05 * k, w = h * photo.width / photo.height, s = Math.min(1, 3.3 * k / w), pu = amount('pulse', t), beat = 1 + 0.03 * pu * Math.exp(-mod(t, 0.5) * 7);
  const [, gy] = eye.project([0, PL * 2, 0.2]); glow(c, x, gy, 1.5 * k, '#000000', 0.42 * (1 - 0.55 * amount('float', t)), 'source-over'); glow(c, x, y - h * 0.5, h * 0.9, accent, 0.4 * amount('charge', t));
  c.save(); c.translate(x, y); c.rotate(0.05 * amount('float', t) * Math.sin(since('float', t) * TAU / 2)); c.scale(s * beat * (1 + 0.05 * q.squash), s * beat * (1 - 0.06 * q.squash)); c.imageSmoothingQuality = 'high'; c.drawImage(photo, -w / 2, -h, w, h); c.restore();
}

export default {
  duration: D, bpm: 120,
  async load() { photo = await picture(config.photo); },
  draw(c, t) {
    const q = parts(t), b = ball(t, photo ? PL * 2 + 3.1 : q.top), spots = [[-1.9, 2.0], [2.35, 1.55], [-0.4, 2.7], [1.2, 2.45], [-1.2, 2.4]];
    const air = paint(t, room, [...shots.map((s, k) => ({ at: LAND[k], x: spots[k][0], z: spots[k][1], c: s.color })), { at: LAND[3], x: 1.2, z: 2.45, c: accent }, { at: HOME + 0.75, x: -1.2, z: 2.4, c: room }]);
    const shake = LAND.reduce((s, l) => s + ring(t, l, 36, 9), 0) * 5 * U, last = smooth(LAND[3] - 0.1, LAND[3] + 0.2, t) * smooth(HOME + 1.0, HOME + 0.7, t);
    const cam = { yaw: move(t, -0.30, [LAND[0] - 0.4, 0.22, SPX.slow], [LAND[1] - 0.4, -0.26, SPX.slow], [LAND[2] - 0.4, 0.14, SPX.slow], [LAND[3] - 0.4, -0.1, SPX.slow], [HOME, -0.30, SPX.glide]), pitch: move(t, 0.25, [LAND[0], 0.2, SPX.glide], [LAND[1], 0.32, SPX.glide], [LAND[2], 0.42, SPX.glide], [LAND[3], 0.2, SPX.glide], [HOME, 0.25, SPX.glide]),
      dist: move(t, 14.2, [LAND[0], 15.6, SPX.glide], [LAND[1], 13.8, SPX.glide], [LAND[2], 14.4, SPX.glide], [HOME, 14.2, SPX.glide]), target: [0, 0.5, 0], F: 1680 * view.k, cx: view.x, cy: view.y + shake };
    const light = mix(air.fog, '#FFFFFF', 0.5).map((v) => v / 255);
    const eye = studio(c, { cam, ...air, blocks: [...plinths(air.fog, t), ...q.list], ball: { p: b, r: R, c: mix(accent, body, last) }, fogK: 0.98, haze: 0.035, spot: 0.35, mirror: 0.14, sun: [-0.8, 1.15, 0.7], sunC: [1.16, 1.05, 0.92], sky: light.map((v) => 0.36 * v + 0.12), fill: light, soft: 0.10, env: 0.35 + 0.35 * Math.sin(t / D * TAU) });
    if (photo) standIn(c, eye, q, t);
    // words
    const big = { max: (WIDE ? 150 : 148) * U, min: 30 * U, weight: 800, track: -0.038, lead: 0.98, lines: 3 }, inkR = inkOn(room, trim), sub = (y) => ({ x: head.x, y, w: head.w, h: 100 * U }), small = { max: 45 * U, min: 20 * U, weight: 600, track: -0.015, lead: 1.2, lines: 2 };
    const L0 = t < LAND[0] ? t + 0.8 : t - D + 0.6;
    if (t < LAND[0] || t > D - 0.6) { const o = { step: 0.03, color: inkR, out: t < LAND[0] ? LAND[0] - 0.35 + 0.8 : 1e9 }, L = say(c, config.productName, head, L0, { ...big, max: 176 * U, ...o }); say(c, config.subtitle, sub(head.y + L.h + 22 * U), L0 - 0.1, { ...small, ...o }); }
    shots.forEach((s, k) => { const a = LAND[k], z = LAND[k + 1]; if (t > a && t < z) { const ink = inkOn(s.color, trim); say(c, s.title, head, t - a - 0.36, { ...big, max: 118 * U, color: ink, out: z - a - 0.72 }); } });
    if (t > LAND[3] && t < HOME + 0.6) say(c, config.productName, head, t - LAND[3] - 0.36, { ...big, max: 176 * U, color: inkOn(accent, trim), out: HOME - LAND[3] - 0.36 });
    const labels = [[-1, config.kicker, room], ...shots.map((s, k) => [LAND[k], s.tag, s.color]), [LAND[3], config.kicker, accent], [HOME + 0.75, config.kicker, room]];
    for (let i = labels.length - 1; i >= 0; i--) if (t >= labels[i][0] + 0.36) { const nx = labels[i + 1]?.[0] ?? 99; txt(c, labels[i][1], SAFE.l, SAFE.t + 28 * U, { size: 31 * U, weight: 700, track: -0.005, color: inkOn(labels[i][2], trim), alpha: smooth(labels[i][0] + 0.36, labels[i][0] + 0.55, t) * (1 - smooth(nx + 0.02, nx + 0.2, t)) }); break; }
    // the button is real glass over the set
    const p = move(t, 0, [LAND[3] + 0.6, 1, SP.snappy], [HOME - 0.05, 0, SP.crisp]);
    if (p > 0.02) {
      const bw = (WIDE ? SAFE.w * 0.4 : SAFE.w * 0.78), bh = 122 * U, x = WIDE ? SAFE.l + bw / 2 : SAFE.cx, y = SAFE.b - (WIDE ? 110 : 80) * U + (1 - p) * 60 * U, k = 1 - 0.05 * press(t, TAP);
      glass(c, [{ x, y, w: bw * k * lerp(0.7, 1, p), h: bh * k, r: bh / 2 }], { bevel: 30 * U, bend: 74 * U, tint: 0.52, alpha: clamp(p), blur: 44 * U, drop: 20 * U, dark: 0.3 });
      say(c, config.cta, { x: x - bw / 2 + 50 * U, y: y - bh / 2 + 16 * U, w: bw - 100 * U, h: bh - 32 * U }, t - LAND[3] - 0.85, { max: 48 * U, min: 17 * U, weight: 700, track: -0.02, lines: 2, align: 'center', valign: 'middle', color: '#1B1820', out: HOME - LAND[3] - 0.98 });
      const hand = smooth(TAP - 0.75, TAP - 0.4, t) * smooth(HOME, HOME - 0.25, t); if (hand > 0.01) { c.save(); c.globalAlpha = hand; pointer(c, x + bw * 0.24, y + 14 * U + (1 - hand) * 70 * U, press(t, TAP), 1.25 * U); c.restore(); }
    }
  },
  events: () => cues({ duration: D, seed: 55, sections: [
    { t: 0, style: 'ambient', root: 58.27, name: 'hello' }, { t: LAND[0], style: 'pulse', root: 58.27, name: 'proof' }, { t: LAND[2], style: 'build', root: 51.91, name: 'sound' }, { t: LAND[3], style: 'drop', root: 58.27, name: 'hero' }, { t: HOME, style: 'ambient', root: 58.27, name: 'home' },
  ] }, (add) => {
    [...LAND, HOME + 0.75].forEach((l, k) => { const pan = [-0.4, 0.45, -0.1, 0.25, -0.25][k]; add(l - 0.62, 'pop', 0.5, { p: 0.9 + k * 0.05 }); add(l, k === 3 ? 'slam' : 'thud', k === 4 ? 0.7 : 1, { pan: pan * 0.5 }); if (k < 4) add(l, 'sub', 0.7); add(l, 'flood', 0.65, { dur: 1.1, pan, to: 0 }); add(l + 0.75, 'latch', 0.6); });
    shots.forEach((s, k) => { const a = LAND[k]; if (s.motion === 'float') add(a + 0.4, 'liquid', 0.4, { dur: 1.4 }); if (s.motion === 'charge') for (let i = 0; i < RIBS; i++) add(a + 0.3 + i * 0.2, 'tick', 0.6, { p: 0.8 + i * 0.09, pan: i / 10 - 0.3 }); if (s.motion === 'pulse') for (let b = a + 0.5; b < LAND[k + 1] - 0.4; b += 0.5) add(b, 'kick', 0.7); });
    add(LAND[3] + 0.6, 'glass', 0.55); add(TAP, 'click', 0.9); add(HOME, 'whoosh', 0.4, { dur: 0.7 });
  }),
};
