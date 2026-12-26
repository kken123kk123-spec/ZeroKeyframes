/** 07 · Cut paper. A day passes over a paper landscape. Each sun grows until it is the next sky, and the hills are relaid sheet by sheet. */
import config from './config.js';
import {
  FONT, SAFE, SP, SPX, TAU, U, W, H, WIDE, clamp, cover, css, cues, cut, fit, hash, hop, inkOn, inOut, inCubic, jitter, layer, lerp, luma, mix, mod, move,
  mulberry32, outCubic, paste, picture, rgba, ring, say, seg, smooth, texture, torn, txt,
} from './kit.js';

const D = 15, S = [0, 3.5, 7.5, 11], END = [3.5, 7.5, 11, 15]; // morning, noon, dusk, night
const days = [config.morning, config.noon, config.dusk, config.night];
const GROW = 0.8, land = { y: WIDE ? H * 0.62 : SAFE.b - 330 * U, h: H }; // hills start here
const sunHome = WIDE ? { x: W * 0.74, y: H * 0.36, r: 150 * U } : { x: SAFE.r - 170 * U, y: land.y - 70 * U, r: 138 * U };

/** One hill: a scissor-cut edge, different for every layer and every time of day. */
function hillPath(n, day) {
  const r = mulberry32(n * 17 + day * 5 + 3), a = r() * TAU, b = 0.7 + r() * 0.7, amp = [92, 74, 64, 54][n] * U, facets = 30;
  return (c) => { c.moveTo(-W * 0.3, H * 1.4); for (let i = 0; i <= facets; i++) { const x = lerp(-W * 0.3, W * 1.3, i / facets), q = x / W * TAU; c.lineTo(x, Math.sin(q * b + a) * amp + Math.sin(q * b * 2.3 + a * 2) * amp * 0.36 + (hash(n * 40 + i + day * 300) - 0.5) * 9 * U); } c.lineTo(W * 1.3, H * 1.4); c.closePath(); };
}
const hillY = (n) => land.y + [0, 92, 196, 306][n] * U * (WIDE ? 0.82 : 1);
/** Leaf cut-outs, after the scissors rather than after nature. */
function leaf(c, x, y, k, a, col, lobes, seed) {
  c.save(); c.translate(x, y); c.rotate(a); c.scale(k, k);
  cut(c, (g) => { const pts = []; for (let i = 0; i <= lobes; i++) { const v = i / lobes, w = Math.sin(v * Math.PI) * 58 + 12; pts.push([w, -v * 250], [w * 0.34 + 6, -(v + 0.5 / lobes) * 250]); }
    g.moveTo(0, 60); g.lineTo(9, 0); pts.forEach(([a2, b], i) => { const p = pts[i - 1] || [9, 0]; g.quadraticCurveTo((p[0] + a2) / 2 + 9, (p[1] + b) / 2, a2, b); }); g.quadraticCurveTo(6, -290, 0, -296);
    [...pts].reverse().forEach(([a2, b], i, all) => { const p = all[i - 1] || [0, -296]; g.quadraticCurveTo(-(p[0] + a2) / 2 - 9, (p[1] + b) / 2, -a2, b); }); g.lineTo(-9, 0); g.closePath(); }, col, { edge: 3.5, blur: 12, dy: 7, fibre: 0 });
  c.restore();
}
function scenery(c, n, day, t) { // what grows on a layer
  const p = days[day], sway = Math.sin(t * TAU / 3 + n) * 0.035, up = (i) => 1;
  if (n === 1) for (let i = 0; i < 4; i += 2) { const x = W * [0.08, 0.2, 0.62, 0.94][i], s = [0.62, 0.42, 0.5, 0.74][i] * U; leaf(c, x, 26 * U, s, sway * (i % 2 ? 1 : -1) + (i - 1.5) * 0.06, p[(4 + i % 2)], 3, i + 5); }
  if (n === 3) for (const i of [0, 1, 4]) { const x = W * [-0.01, 0.13, 0.5, 0.86, 1.0][i], s = [1.15, 0.8, 0.52, 0.86, 1.2][i] * U; leaf(c, x, 60 * U, s, [0.3, 0.12, -0.08, -0.16, -0.34][i] + sway * 1.4, mix(p[[1, 3, 1, 2, 1][i]], p[4], i === 2 ? 0.4 : 0.08), 4, i + 20); }
}
const star = (c, r1, r2, n) => { for (let i = 0; i < n * 2; i++) { const a = i * Math.PI / n - TAU / 4, r = i % 2 ? r2 : r1; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.closePath(); };

function sun(c, day, t, at, grown, wob) {
  const p = days[day], { x, y, r } = sunHome, inn = move(t, 0, [at, 1, SPX.bounce]), rise = move(t, 320 * U, [at, 0, SP.apple]), full = Math.hypot(W, H) * 1.06;
  if (inn < 0.01) return; const R = lerp(r * inn, full, grown), beat = 1 + 0.035 * Math.exp(-mod(t, 0.5) * 7) * (1 - grown), sy = y + rise - 26 * U * Math.sin(t * TAU / 7.5);
  const night = day === 3;
  c.save(); c.translate(x, sy); c.scale(beat, beat); c.rotate(wob * 0.012 + t * 0.05);
  if (grown < 0.3 && !night) for (let i = 0; i < 14; i++) { c.save(); c.rotate(i * TAU / 14); const g = 1 - grown * 3.3; cut(c, (q) => { q.moveTo(-15 * U, -R - 20 * U); q.lineTo(15 * U, -R - 20 * U); q.lineTo(5 * U, -R - (i % 2 ? 84 : 58) * U * g); q.lineTo(-7 * U, -R - (i % 2 ? 82 : 60) * U * g); q.closePath(); }, p[1], { edge: 3 * U, blur: 7 * U, dy: 4 * U, fibre: 0 }); c.restore(); }
  cut(c, (q) => { const n = 44; for (let i = 0; i < n; i++) { const a = i * TAU / n, d = R + (hash(i + day * 60) - 0.5) * 7 * U; q.lineTo(Math.cos(a) * d, Math.sin(a) * d); } q.closePath(); }, p[1], { edge: 7 * U, blur: 26 * U, dy: 12 * U, fibre: 0 });
  if (night && grown < 0.02) [[-0.35, -0.3, 0.2], [0.3, 0.1, 0.27], [-0.18, 0.42, 0.13]].forEach(([a, b, q]) => { c.beginPath(); c.arc(a * R, b * R, q * R, 0, TAU); c.fillStyle = rgba(mix(p[1], '#B49A63', 0.42), 0.8); c.fill(); });
  c.restore();
}
function stars(c, t, wob) {
  const show = (i) => move(t, 0, [S[3] + 0.5 + i * 0.09, 1, SPX.bounce]), gone = smooth(END[3] - 0.75, END[3] - 0.45, t);
  for (let i = 0; i < 9; i++) { const p = show(i) * (1 - gone); if (p < 0.01) continue; const x = W * (0.07 + 0.108 * i), y = SAFE.t * (0.22 + 0.42 * hash(i * 9 + 2)), a = Math.sin(t * TAU / 2.5 + i) * 0.05;
    c.save(); c.translate(x, -20); c.rotate(a); c.strokeStyle = 'rgba(251,239,210,.65)'; c.lineWidth = 2.4 * U; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, y * p); c.stroke(); c.translate(0, y * p); c.rotate(wob * 0.03 + i); cut(c, (g) => star(g, (26 + 10 * (i % 3)) * U, 10 * U, 5), days[3][1], { edge: 0, blur: 8 * U, dy: 5 * U, fibre: 0 }); c.restore(); }
}
function clouds(c, day, t, a, b) {
  const inn = move(t, 0, [a, 1, SP.apple]) * (1 - smooth(b - 0.7, b - 0.25, t)); if (inn < 0.01) return;
  [[0.16, 0.06, 1], [0.82, 0.085, 0.74]].forEach(([x, y, k], i) => { const px = lerp(i ? W * 1.3 : -W * 0.3, W * x, inn) + 26 * U * Math.sin(t * 0.7 + i * 2); c.save(); c.translate(px, H * y); c.scale(k * U, k * U);
    cut(c, (g) => { g.moveTo(-130, 40); g.bezierCurveTo(-190, 40, -180, -30, -120, -22); g.bezierCurveTo(-110, -88, -20, -92, 2, -40); g.bezierCurveTo(40, -84, 110, -58, 100, -14); g.bezierCurveTo(168, -20, 176, 40, 120, 40); g.closePath(); }, '#FFFBF0', { edge: 0, blur: 14, dy: 9, fibre: 0 }); c.restore(); });
}

// ── words: straight on the sky, or on a torn note held by tape ──
const board = WIDE ? { x: SAFE.l, y: SAFE.t + 20 * U, w: SAFE.w * 0.54, h: SAFE.h * 0.62 } : { x: SAFE.l, y: SAFE.t + 8 * U, w: SAFE.w, h: Math.max(330 * U, sunHome.y - sunHome.r - 118 * U - SAFE.t) };
function note(c, i, t, a, b) {
  const card = config.cards[i]; if (!card || t < a - 0.1 || t > b) return;
  const p = move(t, 0, [a + 0.35, 1, SP.apple]), out = inCubic(seg(t, b - 0.75, b - 0.3)), pad = 46 * U, col = '#FFFBF0', im = card.im, w = board.w - 20 * U, h = im && !WIDE ? Math.min(SAFE.h * 0.66, 660 * U) : Math.min(board.h, 430 * U);
  if (p < 0.005 || out >= 1) return; const dir = i % 2 ? 1 : -1, cx = board.x + board.w / 2, cy = board.y + h / 2 + 6 * U, lift = (1 - p) * -H * 0.62 - out * H * 0.72;
  c.save(); c.translate(cx, cy + lift); c.rotate(dir * (0.022 + (1 - p) * 0.22 - out * 0.16));
  const e = torn(500 + i, 0, 840, 15), k = w / 840, path = (g) => { e.forEach(([x, y], j) => g[j ? 'lineTo' : 'moveTo'](x * k - w / 2, h / 2 + y * U - 8 * U)); g.lineTo(w / 2, -h / 2); g.lineTo(-w / 2, -h / 2); g.closePath(); };
  cut(c, path, col, { edge: 0, blur: 34 * U, dy: 18 * U, dark: 0.38, fibre: 0 });
  c.save(); c.translate(0, -h / 2 + 2 * U); c.rotate(-0.03 * dir); c.fillStyle = rgba(days[i + 1][i ? 2 : 3], 0.86); c.fillRect(-105 * U, -24 * U, 210 * U, 48 * U); c.fillStyle = 'rgba(255,255,255,.22)'; for (let x = -100; x < 100; x += 22) c.fillRect(x * U, -24 * U, 9 * U, 48 * U); c.restore();
  let y = -h / 2 + 58 * U, L = -w / 2 + pad, ww = w - pad * 2;
  if (im) { // the print sits above the words in portrait and beside them in landscape
    const pw = WIDE ? ww * 0.42 : ww, ph = WIDE ? h - 116 * U : h * 0.46; c.save(); c.beginPath(); c.rect(L, y, pw, ph); c.clip(); cover(c, im, L, y, pw, ph, 1.05 + 0.03 * (t - a)); c.restore();
    if (WIDE) { L += pw + 34 * U; ww -= pw + 34 * U; } else y += ph + 24 * U;
  }
  // the words are written once the note hangs still, so they are never read in flight
  const lt = t - a - 0.72, leave = b - 0.98 - a - 0.72;
  txt(c, card.tag, L, y + 30 * U, { size: 31 * U, weight: 700, color: days[i + 1][i ? 3 : 4], alpha: smooth(0, 0.18, lt) * (1 - smooth(leave, leave + 0.2, lt)) });
  say(c, card.text, { x: L, y: y + 54 * U, w: ww, h: h / 2 - (y + 54 * U) - 38 * U }, lt, { max: 92 * U, min: 22 * U, weight: 800, track: -0.034, lead: 1.04, lines: 4, color: '#1D1720', out: leave });
  c.restore();
}

export default {
  duration: D, bpm: 120,
  async load() { for (const c of config.cards) if (c.photo) c.im = await picture(c.photo); },
  draw(c, t) {
    const day = t < S[1] ? 0 : t < S[2] ? 1 : t < S[3] ? 2 : 3, next = (day + 1) % 4, wob = jitter(3, t, 1), grown = inCubic(seg(t, END[day] - GROW, END[day])) * 0.35 + inOut(seg(t, END[day] - GROW, END[day])) * 0.65;
    const age = t - S[day], sky = days[day][0], tilt = ring(t, S[day], 26, 7) * 5 * U, T0 = (n) => END[day] - 0.86 + n * 0.07;
    c.fillStyle = css(sky); c.fillRect(0, 0, W, H);
    // tomorrow's sun is already waiting behind the hills when the film ends, so the loop closes
    const cx = SAFE.cx, drift = Math.sin(t / D * TAU) * 14 * U; c.save(); c.translate(drift, tilt);
    if (day === 3) stars(c, t, wob); else clouds(c, day, t, S[day] + 0.25, END[day]);
    // the sun is printed in the colour of the sky it is about to become
    sun(c, day, day === 0 ? t + 3 : t, day === 0 ? 0 : S[day] - 0.02, 0, wob); c.restore();
    if (grown > 0) { c.save(); c.translate(drift, tilt); const g = sunHome, R = lerp(g.r * 0.2, Math.hypot(W, H) * 1.08, grown); c.translate(g.x, g.y - 26 * U * Math.sin(t * TAU / 7.5)); cut(c, (q) => { for (let i = 0; i < 60; i++) { const a = i * TAU / 60, d = R + (hash(i + 7) - 0.5) * 10 * U; q.lineTo(Math.cos(a) * d, Math.sin(a) * d); } q.closePath(); }, days[next][0], { edge: 8 * U, blur: 36 * U, dy: 10 * U, fibre: 0 }); c.restore(); if (next === 0) { c.save(); c.translate(drift, tilt); sun(c, 0, (t - D) + 3 , 3 - 0.42, 0, wob); c.restore(); } }
    for (let n = 0; n < 4; n++) {
      const par = (n + 1) * 7 * U * Math.sin(t / D * TAU), y = hillY(n), over = move(t, 1, [T0(n), 0, { stiffness: 260, damping: 27, mass: 1 }]), bounce = 5 * U * Math.sin(t * TAU / 2.5 + n * 1.3);
      c.save(); c.translate(par, y + bounce + (1 - over) * 300 * U); scenery(c, n, day, t); // the old sheet slips down behind the new one
      cut(c, hillPath(n, day), days[day][n + 2], { fibre: 0, edge: 4.5 * U, blur: 40 * U, dy: -5 * U, dark: 0.3, seed: n + day * 4 }); c.restore();
      if (over < 0.999) { c.save(); c.translate(par, y + bounce + over * (H - y + 320 * U)); scenery(c, n, next, t); cut(c, hillPath(n, next), days[next][n + 2], { fibre: 0, edge: 4.5 * U, blur: 40 * U, dy: -5 * U, dark: 0.3, seed: n + next * 4 }); c.restore(); }
    }
    texture(c, 'paper', 0, 0, W, H, 0.36, 3 * U); // one grain for the whole picture, held still while the paper moves
    // words
    const big = { max: (WIDE ? 128 : 124) * U, min: 30 * U, weight: 800, track: -0.036, lead: 1.0, lines: 4 }, tag = { size: 33 * U, weight: 700 }, body = { ...board, y: board.y + 54 * U, h: board.h - 54 * U };
    const inkM = inkOn(days[0][0], '#2A1512', '#FFFBF0'), inkN = inkOn(days[3][0], '#1D1720', days[3][1]);
    if (day === 0 || t > D - 0.5) { const lt = day === 0 ? t + 0.5 : t - D + 0.5, out = END[0] - GROW + 0.32; say(c, config.title, body, lt, { ...big, step: 0.02, color: inkM, out }); txt(c, config.stamp, board.x, board.y + 30 * U, { ...tag, color: inkM, alpha: smooth(0.05, 0.3, lt) * (1 - smooth(out, out + 0.2, lt)) }); }
    note(c, 0, t, S[1], END[1]); note(c, 1, t, S[2], END[2]);
    if (day === 3) { const lt = age - 0.3, out = END[3] - S[3] - GROW - 0.42; say(c, config.quote, body, lt, { ...big, color: inkN, out }); txt(c, config.author, board.x, board.y + 30 * U, { ...tag, color: inkN, alpha: smooth(0.1, 0.4, lt) * (1 - smooth(out, out + 0.2, lt)) }); }
  },
  events: () => cues({ duration: D, seed: 77, sections: [
    { t: 0, style: 'ambient', root: 65.41, name: 'morning' }, { t: 3.5, style: 'pulse', root: 65.41, name: 'noon' }, { t: 7.5, style: 'build', root: 58.27, name: 'dusk' }, { t: 11, style: 'ambient', root: 49, name: 'night' },
  ] }, (add) => {
    S.forEach((s, i) => {
      add(END[i] - GROW, 'paper', 0.7, { dur: 0.8, pan: 0.4, to: -0.2 }); for (let n = 0; n < 4; n++) add(END[i] - 0.86 + n * 0.07 + 0.16, 'flap', 0.5, { p: 1.15 - n * 0.1, pan: n * 0.2 - 0.3 });
      add(s, 'thud', 0.75, { p: 0.95 }); add(s + 0.02, 'pop', 0.5, { p: 0.9 + i * 0.06, pan: 0.3 });
      if (i === 1 || i === 2) { add(s + 0.35, 'paper', 0.6, { dur: 0.35 }); add(s + 0.62, 'stamp', 0.8); add(s + 0.72, 'marker', 0.45, { dur: 0.6, pan: -0.3, to: 0.2 }); add(END[i] - 0.75, 'rip', 0.7, { dur: 0.35 }); }
      if (i === 3) for (let k = 0; k < 9; k++) add(s + 0.62 + k * 0.09, 'glass', 0.22, { p: 1 + (k * 5 % 7) * 0.12, pan: k / 5 - 0.8 });
    });
  }),
};
