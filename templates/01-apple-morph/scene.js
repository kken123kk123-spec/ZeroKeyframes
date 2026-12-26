/** 01 · Liquid glass. The ball is the thread: it leaves the prompt, paints the room, rides the dimmer, crowns the stack. */
import config from './config.js';
import {
  FONT, SAFE, SP, SPX, TAU, U, W, H, WIDE, TALL, boot, clamp, cues, disc, fillSq, fit, glass, glow, hop, inkOn, inOut, lerp, mix, move, mulberry32,
  off, outCubic, paint, pointer, press, report, rgba, ring, say, seg, smooth, smoother, sq, studio, typed, txt,
} from './kit.js';

const D = 15;
// Every picture change and every sound reads its time from here.
const T = { type: 0.3, typeEnd: 2.0, send: 2.5, land: 3.0, drag: 4.0, dragEnd: 6.0, gather: 6.5, land2: 7.0, stack: 8.0, cta: 10.5, tap: 11.5, home: 12.0, land3: 12.5, reset: 13.5 };
const { accent, room, night, tiles } = config;

// ── layout: words on top and glass below in portrait, words left and picture right in landscape ──
const col = WIDE ? { x: SAFE.l, w: SAFE.w * 0.44 } : { x: SAFE.l, w: SAFE.w };
const head = { x: col.x, y: SAFE.t + (WIDE ? 70 * U : 52 * U), w: col.w, h: (WIDE ? 300 : TALL ? 300 : 236) * U };
const stage = WIDE ? { x: W * 0.72, y: H * 0.54, k: U * 1.02 } : { x: SAFE.cx + 6 * U, y: lerp(head.y + head.h, SAFE.b - 190 * U, 0.68), k: U * (TALL ? 1.16 : 1.06) };
const dock = { x: WIDE ? col.x + col.w / 2 : SAFE.cx, y: SAFE.b - (WIDE ? 130 : 92) * U, w: WIDE ? col.w : SAFE.w - 8 * U };

// ── six app tiles with small pictures printed on top ──
let icons;
function iconSheet() {
  if (icons) return icons;
  const n = 3, s = 256, e = off('icons', n * s, n * s), c = e.c;
  tiles.slice(0, 6).forEach((col, i) => {
    c.save(); c.translate((i % n + 0.5) * s, (Math.floor(i / n) + 0.5) * s);
    c.fillStyle = col; c.fillRect(-s / 2, -s / 2, s, s);
    const ink = i === 0 ? accent : inkOn(col); c.fillStyle = c.strokeStyle = ink; c.lineWidth = 17; c.lineCap = c.lineJoin = 'round';
    c.beginPath();
    if (i === 0) { c.moveTo(-32, -50); c.lineTo(54, 0); c.lineTo(-32, 50); c.closePath(); c.fill(); c.stroke(); }
    if (i === 1) { c.arc(0, 0, 30, 0, TAU); c.fill(); for (let a = 0; a < 8; a++) { const q = a * TAU / 8; c.beginPath(); c.moveTo(Math.cos(q) * 54, Math.sin(q) * 54); c.lineTo(Math.cos(q) * 70, Math.sin(q) * 70); c.stroke(); } }
    if (i === 2) { c.moveTo(0, 56); c.bezierCurveTo(-96, -6, -52, -78, 0, -28); c.bezierCurveTo(52, -78, 96, -6, 0, 56); c.fill(); }
    if (i === 3) [-56, -28, 0, 28, 56].forEach((x, j) => { const h = [18, 44, 62, 34, 20][j]; c.beginPath(); c.moveTo(x, -h); c.lineTo(x, h); c.stroke(); });
    if (i === 4) { c.beginPath(); for (let a = 0; a < 8; a++) { const q = a * TAU / 8 - TAU / 4, r = a % 2 ? 22 : 70; c.lineTo(Math.cos(q) * r, Math.sin(q) * r); } c.closePath(); c.fill(); }
    if (i === 5) { c.beginPath(); sq(c, -62, -40, 124, 88, 22); c.fill(); c.beginPath(); sq(c, -22, -58, 44, 30, 10); c.fill(); disc(c, 0, 4, 27, col); disc(c, 0, 4, 13, ink); }
    c.restore();
  });
  return (icons = { cv: e.cv, n, key: 'icons' });
}

// ── choreography of the set ──
const HALF = 0.92, THICK = 0.26;
const scatter = [[-2.25, -1.35, 0.22], [0.1, -1.95, -0.16], [2.3, -1.05, 0.3], [-1.75, 1.15, -0.28], [0.65, 0.75, 0.12], [2.55, 1.5, -0.2]];
const row = (i) => [lerp(-3.1, 3.1, i / 5), -1.2 + (i % 2) * 0.16, 0];
const stackAt = (i) => T.gather + 0.18 + i * 0.16;
const homeAt = (i) => T.home + 0.12 + (5 - i) * 0.09;
function tile(i, t) {
  const a = scatter[i], b = row(i), up = T.drag - 0.55 + i * 0.05, s = stackAt(i), h = homeAt(i), wobble = ring(t, T.stack + 0.02, 18, 6) * 0.02 * i;
  const x = move(t, a[0], [up, b[0], SP.apple], [s, 0, SP.snappy], [h, a[0], SP.apple]);
  const z = move(t, a[1], [up, b[1], SP.apple], [s, 0, SP.snappy], [h, a[1], SP.apple]);
  const yaw = move(t, a[2], [up, 0, SP.apple], [s, 0.42 + i * 0.13, SP.apple], [T.cta - 0.1, 0.42 + i * 0.26, SPX.slow], [h, a[2] , SP.apple]);
  const rest = THICK, high = THICK + i * (THICK * 2 + 0.03);
  const y = move(t, rest, [s, high, SPX.bounce], [h, rest, SP.crisp]) + hop(t, s - 0.05, s + 0.34, 0.9) + hop(t, h - 0.05, h + 0.42, 0.8);
  // the impact travels outward through the tiles
  const far = Math.hypot(a[0], a[1]) * 0.05, jump = hop(t, T.land + far, T.land + far + 0.34, 0.5) + hop(t, T.land3 + far + 0.12, T.land3 + far + 0.42, 0.3);
  const rideX = lerp(-3.1, 3.1, inOut(seg(t, T.drag, T.dragEnd))), near = Math.exp(-((b[0] - rideX) ** 2) * 1.6) * smooth(T.drag - 0.2, T.drag + 0.1, t) * smooth(T.dragEnd + 0.4, T.dragEnd, t);
  return { p: [x + wobble, Math.max(y, rest) + jump - near * 0.1, z], s: [HALF, THICK, HALF], r: 0.2, c: tiles[i % tiles.length], yaw, top: i, gloss: 1 };
}
const topOfStack = THICK * 2 + 5 * (THICK * 2 + 0.03);
function ball(t) {
  const r = 0.46, a = scatter[4], startY = THICK * 2 + r;
  const ride = lerp(-3.1, 3.1, inOut(seg(t, T.drag, T.dragEnd)));
  let x, y, z;
  if (t < T.land) { const p = seg(t, T.send, T.land); x = lerp(a[0], 0, p); z = lerp(a[1], 2.15, p); y = lerp(startY, r, p) + 4 * 3.1 * p * (1 - p); }
  else if (t < T.gather) { x = move(t, 0, [T.land + 0.25, -3.1, SP.apple]); if (t > T.drag) x = ride; z = lerp(2.15, 0.65, outCubic(seg(t, T.land + 0.2, T.drag))); y = r + hop(t, T.land, T.land + 0.42, 0.9) + hop(t, T.land + 0.42, T.land + 0.72, 0.26); }
  else if (t < T.stack) { const p = seg(t, T.gather, T.land2), q = seg(t, T.land2, T.stack); x = q > 0 ? lerp(2.2, 0, q) : lerp(3.1, 2.2, p); z = q > 0 ? lerp(2.4, 0, q) : lerp(0.65, 2.4, p); y = q > 0 ? lerp(r, topOfStack + r, q) + 4 * 2.3 * q * (1 - q) : r + 4 * 1.7 * p * (1 - p); }
  else if (t < T.home) { x = z = 0; y = topOfStack + r + hop(t, T.stack, T.stack + 0.4, 0.5) + hop(t, T.cta, T.cta + 0.42, 0.8); }
  else if (t < T.land3) { const p = seg(t, T.home, T.land3); x = lerp(0, -0.6, p); z = lerp(0, 2.7, p); y = lerp(topOfStack + r, r, p) + 4 * 1.2 * p * (1 - p); }
  else { const p = seg(t, T.land3, T.reset); x = lerp(-0.6, a[0], p); z = lerp(2.7, a[1], p); y = lerp(r, startY, p) + 4 * 1.9 * p * (1 - p); }
  if (t > T.reset) { x = a[0]; z = a[1]; y = startY + hop(t, T.reset, T.reset + 0.36, 0.34); }
  return { p: [x, y, z], r, c: accent };
}
const washes = [{ at: T.land, x: 0, z: 2.15, c: accent }, { at: T.land2, x: 2.2, z: 2.4, c: night }, { at: T.land3, x: -0.6, z: 2.7, c: room }];

function set(c, t) {
  const drag = inOut(seg(t, T.drag, T.dragEnd)), lit = smooth(T.land, T.drag, t) * smooth(T.land3 + 0.6, T.land3 - 0.4, t);
  const sunX = lerp(-0.55, lerp(-1.7, 1.25, drag), smooth(T.land, T.drag, t)) , sun = [lerp(sunX, -0.55, smooth(T.land3 - 0.2, T.reset, t)), 1.05, 0.62];
  const dusk = 1 - 0.35 * lit * (1 - Math.sin(drag * Math.PI) * 0.6) * smooth(T.dragEnd + 0.8, T.dragEnd, t);
  const yaw = move(t, -0.16, [T.land, 0.05, SPX.slow], [T.drag, 0.0, SPX.slow], [T.gather, 0.5, SPX.slow], [T.cta, 0.85, SPX.slow], [T.home, -0.16, SPX.glide]) + 0.05 * Math.sin(t / D * TAU);
  const pitch = move(t, 0.88, [T.drag - 0.4, 0.66, SPX.glide], [T.gather, 0.36, SPX.glide], [T.home, 0.88, SPX.glide]);
  const dist = move(t, 13.6, [T.send, 14.6, SPX.glide], [T.land, 13.4, SP.apple], [T.gather, 14.2, SPX.glide], [T.home, 13.6, SPX.glide]);
  const ty = move(t, 0.2, [T.gather, 1.75, SPX.glide], [T.home, 0.2, SPX.glide]);
  const shake = ring(t, T.land, 34, 9) * 5 + ring(t, T.land2, 34, 9) * 4 + ring(t, T.land3, 34, 9) * 3;
  studio(c, {
    cam: { yaw, pitch, dist, target: [0, ty, 0.2], F: 1500 * stage.k, cx: stage.x, cy: stage.y + shake * U },
    blocks: tiles.slice(0, 6).map((_, i) => tile(i, t)), ball: ball(t), tops: iconSheet(), print: 0.35,
    ...paint(t, room, washes), fogK: 0.9, haze: 0.05, spot: 0.18, mirror: 0.12,
    sun, sunC: [1.18 * dusk, 1.08 * dusk, 0.95 * dusk], sky: [0.4 * dusk, 0.42 * dusk, 0.48 * dusk], soft: 0.07,
  });
}

// ── the glass: bar → dimmer → card → button → bar ──
function control(c, t) {
  const wBar = dock.w, x = dock.x;
  const w = move(t, wBar, [T.gather, wBar * 0.96, SP.apple], [T.cta, wBar * 0.72, SP.snappy], [T.home, wBar, SP.apple]);
  const h = move(t, 124, [T.land, 74, SP.snappy], [T.gather + 0.35, 176, SP.apple], [T.cta, 112, SP.snappy], [T.home, 124, SP.apple]) * U;
  const y = dock.y, squeeze = 1 - 0.035 * press(t, T.tap) - 0.02 * press(t, T.send), r = Math.min(h / 2, 62 * U);
  const slide = smooth(T.land + 0.15, T.land + 0.6, t) * smooth(T.gather + 0.35, T.gather, t), drag = inOut(seg(t, T.drag, T.dragEnd));
  const track = w - 90 * U, kx = x - track / 2 + track * drag, grab = smooth(T.drag - 0.3, T.drag, t) * smooth(T.dragEnd + 0.3, T.dragEnd, t);
  glass(c, [{ x, y, w: w * squeeze, h: h * squeeze, r }], { bevel: 30 * U, bend: 70 * U, tint: lerp(0.5, 0.28, slide), tintC: '#FFFFFF', blur: 46 * U, drop: 22 * U, dark: 0.26 });
  if (slide > 0.01) { // the filled part of the track sits under the glass knob
    c.save(); c.globalAlpha = slide; const th = 16 * U; fillSq(c, x - track / 2 - 20 * U, y - th / 2, track + 40 * U, th, th / 2, 'rgba(20,12,8,.22)');
    fillSq(c, x - track / 2 - 20 * U, y - th / 2, kx - (x - track / 2) + 20 * U, th, th / 2, '#FFFFFF'); c.restore();
    const k = (1 + 0.14 * grab) * U, stretch = Math.abs(Math.cos(drag * Math.PI)) < 1 ? Math.sin(drag * Math.PI) * 0.18 : 0;
    glass(c, [{ x: kx, y, w: 128 * k * (1 + stretch), h: 104 * k * (1 - stretch * 0.4), r: 52 * k }], { bevel: 30 * U, bend: 54 * U, tint: 0.16, alpha: slide, blur: 26 * U, drop: 12 * U, dark: 0.3 });
  }
  const ink = '#121114', inner = { x: x - w / 2 + 44 * U, y: y - h / 2 + 12 * U, w: w - 178 * U, h: h - 24 * U };
  // prompt, typed key by key
  const chars = [...config.promptText].length, gone = smooth(T.send + 0.05, T.send + 0.3, t), back = smooth(T.reset, T.reset + 0.5, t);
  if (t < T.land) {
    c.save(); c.globalAlpha = 1 - gone;
    const caret = typed(c, config.promptText, inner, chars * seg(t, T.type, T.typeEnd), { max: 46 * U, min: 15 * U, weight: 600, track: -0.015, lines: 2, color: ink });
    if (caret && Math.floor(t * 2 + 0.001) % 2 === 0 || t > T.type && t < T.typeEnd) fillSq(c, caret.x + 6 * U, caret.y - caret.size * 0.8, 4 * U, caret.size, 2 * U, accent);
    c.restore();
  } else if (back > 0) { c.save(); c.globalAlpha = back; const L = fit(config.promptText, inner.w, inner.h, { max: 46 * U, min: 15 * U, weight: 600, track: -0.015, lines: 2 }); fillSq(c, inner.x + 6 * U, y - L.h / 2 + L.size * 0.06, 4 * U, L.size, 2 * U, accent); c.restore(); }
  const btn = Math.max(1 - smooth(T.send + 0.1, T.land, t), smooth(T.home + 0.5, T.reset, t)); // send button
  if (btn > 0.01) {
    const p = 1 - 0.14 * press(t, T.send), bx = x + w / 2 - 62 * U; c.save(); c.translate(bx, y); c.scale(btn * p, btn * p); disc(c, 0, 0, 40 * U, accent);
    c.strokeStyle = inkOn(accent, '#121114', '#FFFFFF'); c.lineWidth = 6.5 * U; c.lineCap = c.lineJoin = 'round'; c.beginPath(); c.moveTo(0, 16 * U); c.lineTo(0, -15 * U); c.moveTo(-14 * U, -2 * U); c.lineTo(0, -16 * U); c.lineTo(14 * U, -2 * U); c.stroke(); c.restore();
  }
  // finished card, then button
  const box = { x: x - w / 2 + 40 * U, w: w - 80 * U, y: y - h / 2, h };
  if (t > T.stack - 0.3 && t < T.cta + 0.4) {
    const q = t - T.stack + 0.05, p = outCubic(seg(t, T.stack - 0.05, T.stack + 0.35)), out = 1 - smooth(T.cta - 0.12, T.cta + 0.08, t), cx = box.x + 46 * U;
    c.save(); c.globalAlpha = out; c.translate(cx, y); c.scale(p, p); disc(c, 0, 0, 44 * U, accent); c.strokeStyle = inkOn(accent, '#121114', '#FFFFFF'); c.lineWidth = 8 * U; c.lineCap = c.lineJoin = 'round';
    c.beginPath(); c.moveTo(-17 * U, 1 * U); c.lineTo(-5 * U, 14 * U); c.lineTo(19 * U, -13 * U); c.stroke(); c.restore();
    say(c, config.doneSub, { x: cx + 72 * U, y: y - 60 * U, w: box.w - 126 * U, h: 120 * U }, q, { max: 40 * U, min: 14 * U, weight: 600, track: -0.015, lead: 1.2, valign: 'middle', color: ink, out: T.cta - 0.15 - T.stack });
  }
  if (t > T.cta && t < T.reset) say(c, config.cta, { ...box, y: y - h / 2 + 16 * U, h: h - 32 * U }, t - T.cta - 0.1, { max: 46 * U, min: 15 * U, weight: 700, track: -0.02, align: 'center', valign: 'middle', lines: 2, color: ink, out: T.home - T.cta - 0.2 });
  // the hand
  const inX = move(t, x + w * 0.2, [1.75, x + wBar / 2 - 58 * U, SP.apple], [T.land + 0.1, x - track / 2, SP.apple], [T.cta + 0.3, x + 60 * U, SP.apple]);
  const px = t > T.drag && t < T.gather ? kx : inX, show = smooth(1.7, 2.0, t) * smooth(T.gather + 0.1, T.dragEnd + 0.15, t) + smooth(T.cta + 0.3, T.cta + 0.6, t) * smooth(T.home + 0.35, T.home, t);
  const py = move(t, y + 70 * U, [1.75, y + 6 * U, SP.apple]);
  if (show > 0.01) { c.save(); c.globalAlpha = show; pointer(c, px, py + 8 * U, press(t, T.send) + grab + press(t, T.tap), 1.25 * U); c.restore(); }
}

function words(c, t) {
  const o = { max: (WIDE ? 128 : 118) * U, min: 30 * U, weight: 800, track: -0.034, lead: 1.0, lines: 3 };
  const inkA = inkOn(room), inkB = inkOn(accent), inkC = inkOn(night);
  const ghost = t > T.reset ? t - D : t; // the opening line is already standing when the loop comes round
  if (t < T.land + 0.3 || t > T.reset - 0.2) say(c, config.opening, head, t > T.reset - 0.2 ? t - T.reset + 0.1 : 9 + ghost, { ...o, color: inkA, out: t > T.reset - 0.2 ? 1e9 : 9 + T.send });
  if (t > T.land && t < T.land2) say(c, config.sliderLabel, head, t - T.land - 0.42, { ...o, color: inkB, out: T.gather - T.land - 0.42 });
  if (t > T.land2 && t < T.land3) say(c, config.doneTitle, head, t - T.land2 - 0.45, { ...o, color: inkC, out: T.home - T.land2 - 0.45 });
  const p = Math.min(1, smooth(T.land2, T.land2 + 0.35, t)), inkNow = t < T.land + 0.3 || t > T.land3 + 0.45 ? inkA : t < T.land2 + 0.35 ? inkB : inkC;
  const edge = Math.min(1, Math.abs(t - T.land - 0.3) * 5, Math.abs(t - T.land2 - 0.35) * 5, Math.abs(t - T.land3 - 0.45) * 5);
  txt(c, config.brand, head.x, SAFE.t + 26 * U, { size: 27 * U, weight: 700, track: -0.01, color: inkNow, alpha: edge });
}

export default {
  duration: D, bpm: 120,
  draw(c, t) { set(c, t); words(c, t); control(c, t); },
  events: () => cues({ duration: D, seed: 11, sections: [
    { t: 0, style: 'ambient', root: 55, name: 'prompt' }, { t: 3, style: 'pulse', root: 55, name: 'light' }, { t: 7, style: 'build', root: 49, name: 'stack' }, { t: 8, style: 'drop', root: 55, name: 'ready' }, { t: 12.5, style: 'ambient', root: 55, name: 'home' },
  ] }, (add) => {
    const r = mulberry32(4), n = Math.min(26, [...config.promptText].length);
    for (let i = 0; i < n; i++) add(lerp(T.type, T.typeEnd, i / n), i % 6 === 5 ? 'space' : 'key', 0.5 + r() * 0.25, { p: 0.92 + r() * 0.16, pan: lerp(-0.35, 0.35, i / n) });
    add(T.send, 'click', 0.9, { pan: 0.4 }); add(T.send, 'whoosh', 0.45, { dur: 0.5, pan: 0.3, to: 0 });
    add(T.land, 'slam', 1); add(T.land, 'sub', 0.9); add(T.land, 'flood', 0.7, { dur: 1.1 });
    add(T.drag, 'latch', 0.8, { pan: -0.4 }); add(T.drag, 'slide', 0.5, { dur: 2, pan: -0.5, to: 0.5 });
    tiles.slice(0, 6).forEach((_, i) => { add(T.drag + (0.12 + 0.76 * i / 5) * 2, 'tick', 0.55, { p: 0.9 + i * 0.06, pan: lerp(-0.5, 0.5, i / 5) }); add(stackAt(i) + 0.3, 'cap', 0.6 + i * 0.05, { p: 0.85 + i * 0.05 }); add(homeAt(i) + 0.4, 'flap', 0.35, { p: 1.1 - i * 0.04, pan: scatter[i][0] / 5 }); });
    add(T.dragEnd, 'latch', 0.8, { pan: 0.4 }); add(T.land2, 'thud', 0.9, { pan: 0.2 }); add(T.land2, 'flood', 0.7, { dur: 1.1 }); add(T.stack - 0.9, 'riser', 0.35, { dur: 0.9 });
    add(T.stack, 'slam', 0.9); add(T.stack, 'glass', 0.7); add(T.cta, 'liquid', 0.6, { dur: 0.5 }); add(T.tap, 'click', 0.9); add(T.home, 'whoosh', 0.45, { dur: 0.5 });
    add(T.land3, 'thud', 0.9); add(T.land3, 'flood', 0.6, { dur: 1.1 }); add(T.reset, 'pop', 0.6);
  }),
};
