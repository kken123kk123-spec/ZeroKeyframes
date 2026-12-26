/** 04 · One line explains it. The camera follows a rolling ball, the ball leaves a pen line, the line draws every idea. */
import config from './config.js';
import {
  FONT, SAFE, SP, SPX, TAU, U, W, H, WIDE, bezier, boot, clamp, cover, css, cues, cut, disc, fit, glow, hash, hop, inkOn, inOut, jitter, lerp, luma, measure, mix, mod, move,
  mulberry32, onTwelves, outCubic, picture, pieces, rgba, ring, say, seg, smooth, sq, stroke, texture, torn, txt,
} from './kit.js';

const D = 15, LEN = 3;
const T = { draw: 0.1, drawn: 1.75, leave: 2.38, pan: 2.45 }; // inside every three-second sheet
const { ink, accent, marker, papers } = config;
const sheets = [{ kind: 'ask', drawing: 'question' }, ...config.steps.slice(0, 3).map((s, i) => ({ ...s, kind: 'step', no: i + 1 })), { kind: 'end', title: config.closing, desc: config.brand, drawing: 'heart' }];
while (sheets.length < 5) sheets.splice(sheets.length - 1, 0, sheets[sheets.length - 2]);
const inkFor = (i) => inkOn(papers[i], ink, '#FFFDF6'), pop = (i) => (papers[i] === marker ? '#FFFDF6' : marker);

// words on top, drawing in the middle, detail below. In landscape: words left, drawing right.
const art = WIDE ? { x: W * 0.72, y: H * 0.47, k: 300 * U } : { x: SAFE.cx, y: SAFE.t + SAFE.h * 0.6, k: Math.min(SAFE.w * 0.4, SAFE.h * 0.235) };
const ground = art.y + art.k; // the line everything grows from
const head = WIDE ? { x: SAFE.l, y: SAFE.t + 130 * U, w: SAFE.w * 0.44, h: 420 * U } : { x: SAFE.l, y: SAFE.t + 70 * U, w: SAFE.w, h: art.y - art.k * 1.12 - SAFE.t - 70 * U };
const foot = WIDE ? { x: SAFE.l, y: ground + 46 * U, w: SAFE.w * 0.4, h: 190 * U } : { x: SAFE.l, y: ground + 50 * U, w: SAFE.w, h: SAFE.b - ground - 56 * U };

// ── one-line drawings, in units of the art box. Each enters on the ground at the left and leaves on the right ──
function pen(x, y) {
  const p = [[x, y]], last = () => p[p.length - 1];
  return { p,
    to(a, b) { const [u, v] = last(); for (let i = 1; i <= 10; i++) p.push([lerp(u, a, i / 10), lerp(v, b, i / 10)]); return this; },
    curve(b, c, d) { p.push(...bezier(last(), b, c, d, 36).slice(1)); return this; },
    round(a, b, r, dir) { // corner of radius r at (a, b), leaving towards dir
      const [u, v] = last(), l = Math.hypot(a - u, b - v) || 1, s = [a - (a - u) / l * r, b - (b - v) / l * r], e = [a + dir[0] * r, b + dir[1] * r]; this.to(...s);
      p.push(...bezier(s, [lerp(s[0], a, 0.6), lerp(s[1], b, 0.6)], [lerp(e[0], a, 0.6), lerp(e[1], b, 0.6)], e, 14).slice(1)); return this; } };
}
const up = [0, -1], down = [0, 1], right = [1, 0], left = [-1, 0];
const DRAW = {
  question: () => pen(-3, 1).curve([-1.9, 1], [-1.35, 1.02], [-1.05, 0.7]).curve([-0.8, 0.4], [-0.95, -0.1], [-0.74, -0.42]).curve([-0.5, -1.06], [0.62, -1.1], [0.66, -0.36]).curve([0.68, 0.1], [0.02, 0.06], [0.0, 0.52]).curve([-0.01, 0.66], [-0.17, 0.74], [-0.17, 0.87]).curve([-0.17, 1.08], [0.17, 1.08], [0.17, 0.87]).curve([0.17, 0.7], [-0.1, 0.72], [-0.06, 0.9]).curve([0, 1.04], [0.4, 1], [0.7, 1]),
  bubble: () => pen(-3, 1).to(-0.72, 1).curve([-0.6, 1], [-0.5, 0.8], [-0.46, 0.5]).round(-1.08, 0.5, 0.22, up).round(-1.08, -0.86, 0.22, right).round(1.08, -0.86, 0.22, down).round(1.08, 0.5, 0.22, left).to(-0.08, 0.5).curve([-0.3, 0.5], [-0.3, 0.98], [0.1, 1]),
  cards: () => pen(-3, 1).round(-1.16, 1, 0.05, up).round(-1.16, -0.18, 0.12, right).round(-0.5, -0.18, 0.12, down).round(-0.5, 1, 0.05, right).round(-0.36, 1, 0.04, up).round(-0.36, -0.86, 0.12, right).round(0.36, -0.86, 0.12, down).round(0.36, 1, 0.04, right).round(0.5, 1, 0.05, up).round(0.5, -0.18, 0.12, right).round(1.16, -0.18, 0.12, down).round(1.16, 1, 0.05, right),
  play: () => pen(-3, 1).round(-0.66, 1, 0.05, up).round(-0.66, -0.94, 0.2, right).round(0.66, -0.94, 0.2, down).round(0.66, 1, 0.05, right),
  heart: () => pen(-3, 1).curve([-1.6, 1], [-0.5, 1.02], [0, 0.94]).curve([-0.6, 0.5], [-1.08, 0.1], [-1.02, -0.36]).curve([-0.96, -0.9], [-0.22, -0.98], [0, -0.4]).curve([0.22, -0.98], [0.96, -0.9], [1.02, -0.36]).curve([1.08, 0.1], [0.6, 0.5], [0, 0.94]).curve([0.2, 1.02], [0.5, 1], [0.8, 1]),
  photo: () => pen(-3, 1).to(1.2, 1),
};
/** Every sheet's piece of the line, in world px. World x runs one frame width per sheet. */
const tracks = sheets.map((s, i) => {
  const pts = (DRAW[s.photo ? 'photo' : s.drawing] || DRAW.heart)().p, ox = i * W, near = pts.map(([x, y]) => [ox + art.x + x * art.k, art.y + y * art.k]).filter(([x], k) => x > ox + 1 || k > 11);
  near.unshift([ox, ground]); return { pts: near, end: near[near.length - 1] };
});

const camera = (t) => { let x = 0; for (let i = 0; i < 5; i++) x += W * move(t, 0, [i * LEN + T.pan, 1, { stiffness: 150, damping: 23, mass: 1 }]); return x; };

function washi(c, x, y, w, a, col) { c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = rgba(col, 0.82); c.beginPath(); const h = 40 * U; c.moveTo(-w / 2, -h / 2); c.lineTo(w / 2, -h / 2); for (let i = 0; i <= 6; i++) c.lineTo(w / 2 + (i % 2 ? 5 : 0) * U, -h / 2 + h * i / 6); c.lineTo(-w / 2, h / 2); for (let i = 6; i >= 0; i--) c.lineTo(-w / 2 - (i % 2 ? 5 : 0) * U, -h / 2 + h * i / 6); c.fill(); c.restore(); }
/** Marker: broad, slightly uneven, never quite inside the lines. */
function swipe(c, x, y, w, h, p, col, seed = 1) {
  if (p <= 0) return; const e = torn(300 + seed, 0, 420, 5); c.save(); c.fillStyle = css(col); c.beginPath();
  e.forEach(([a, b], i) => c[i ? 'lineTo' : 'moveTo'](x + a / 420 * w * p, y + b * U * 0.6 - 0.012 * a / 420 * w)); [...e].reverse().forEach(([a, b]) => c.lineTo(x + a / 420 * w * p + 9 * U, y + h - b * U * 0.6 - 0.012 * a / 420 * w)); c.closePath(); c.fill(); c.restore();
}
/** Colour that lands behind the line once the shape is closed. */
function fills(c, i, t) {
  const s = sheets[i], k = art.k, col = pop(i), paper = '#FFFDF6', w = (a) => clamp(move(t, 0, [a, 1, SPX.bounce]), 0, 1.3), lw = 13 * U;
  c.save(); c.translate(i * W + art.x, art.y);
  const grow = (a, x, y, fn) => { const p = w(a); if (p > 0.005) { c.save(); c.translate(x * k, y * k); c.scale(p, p); fn(); c.restore(); } };
  const mark = (x, y, r, fill) => { c.beginPath(); c.arc(x * k, y * k, r * k, 0, TAU); c.fillStyle = css(fill); c.fill(); };
  if (s.photo) {
    const im = s.im, p = w(0.3), pw = 1.9 * k, ph = 1.62 * k; c.save(); c.rotate(-0.03 + (1 - p) * 0.3); c.scale(Math.max(0.001, p), Math.max(0.001, p)); c.translate(-pw / 2, -ph * 0.62);
    cut(c, (g) => g.rect(-16 * U, -16 * U, pw + 32 * U, ph + 32 * U), '#FFFFFF', { edge: 0, fibre: 0.4, box: [-20 * U, -20 * U, pw + 40 * U, ph + 40 * U] }); if (im) cover(c, im, 0, 0, pw, ph, 1.04 + 0.03 * t, 0.5, 0.5); washi(c, pw / 2, -18 * U, 190 * U, -0.05, col); c.restore();
  } else if (s.drawing === 'question') { grow(-1, 0.02, -0.3, () => mark(0.06, 0.06, 0.62, col)); }
  else if (s.drawing === 'bubble') {
    grow(1.05, 0, -0.18, () => { c.beginPath(); sq(c, -1.03 * k, -0.6 * k, 2.16 * k, 1.36 * k, 0.24 * k); c.fillStyle = css(paper); c.fill(); });
    [0.62, 0.86, 0.44].forEach((len, j) => { const p = outCubic(seg(t, 1.35 + j * 0.24, 1.65 + j * 0.24)); if (p > 0) swipe(c, -0.78 * k, (-0.56 + j * 0.34) * k, 2 * len * k * 0.9, 0.17 * k, p, j === 1 ? accent : ink, j + 4); });
  } else if (s.drawing === 'cards') {
    const lift = -0.0;
    [[-0.83, 0.41, '#FF7F5C'], [0, 0.07, marker], [0.83, 0.41, '#BFE8D2']].forEach(([x, y, f], j) => grow(0.85 + j * 0.25, x, y + lift, () => { const hh = j === 1 ? 1.78 : 1.1, ww = j === 1 ? 0.72 : 0.66; c.beginPath(); sq(c, (-ww / 2 + 0.03) * k, (-hh / 2 + 0.03) * k, ww * k, hh * k, 0.1 * k); c.fillStyle = f; c.fill();
      if (j === 0) mark(0, -0.1, 0.17, paper); if (j === 2) { c.fillStyle = css(ink); c.beginPath(); for (let a = 0; a < 10; a++) { const q = a * TAU / 10 - TAU / 4, r = (a % 2 ? 0.08 : 0.19) * k; c.lineTo(Math.cos(q) * r, Math.sin(q) * r - 0.08 * k); } c.fill(); }
      if (j === 1) { c.strokeStyle = css(ink); c.lineWidth = 26 * U; c.lineCap = c.lineJoin = 'round'; stroke(c, [[-0.17 * k, 0.0], [-0.03 * k, 0.15 * k], [0.21 * k, -0.18 * k]], outCubic(seg(t, 1.72, 1.98))); } }));
  } else if (s.drawing === 'play') {
    grow(0.9, 0, 0.03, () => { c.beginPath(); sq(c, -0.62 * k, -0.93 * k, 1.32 * k, 1.9 * k, 0.2 * k); c.fillStyle = css(paper); c.fill(); });
    grow(1.25, 0, -0.14, () => { const beat = 1 + 0.08 * Math.exp(-mod(t, 0.5) * 7); c.scale(beat, beat); mark(0, 0, 0.4, accent); c.fillStyle = css(paper); c.beginPath(); c.moveTo(-0.12 * k, -0.19 * k); c.lineTo(0.2 * k, 0); c.lineTo(-0.12 * k, 0.19 * k); c.closePath(); c.lineJoin = 'round'; c.lineWidth = 0.06 * k; c.strokeStyle = css(paper); c.stroke(); c.fill(); });
    swipe(c, -0.44 * k, 0.6 * k, 0.88 * k, 0.09 * k, outCubic(seg(t, 1.3, 1.5)), mix(paper, ink, 0.16), 9); swipe(c, -0.44 * k, 0.6 * k, 0.88 * k, 0.09 * k, seg(t, 1.5, 3), accent, 9);
  } else {
    grow(1.15, 0.03, -0.02, () => { const b = 1 + 0.05 * Math.exp(-mod(t, 0.5) * 7); c.scale(b, b); c.beginPath(); const q = pen(0, 0.96).curve([-0.6, 0.5], [-1.08, 0.1], [-1.02, -0.36]).curve([-0.96, -0.9], [-0.22, -0.98], [0, -0.4]).curve([0.22, -0.98], [0.96, -0.9], [1.02, -0.36]).curve([1.08, 0.1], [0.6, 0.5], [0, 0.96]).p; q.forEach(([x, y], j) => c[j ? 'lineTo' : 'moveTo'](x * k, y * k)); c.fillStyle = '#FF5A4A'; c.fill(); });
  }
  c.restore();
}
function line(c, i, p, t) {
  const tick = Math.floor(t * 8 + 1e-6), pts = tracks[i].pts.map(([x, y], j) => [x + (hash(j * 3 + tick * 7 % 91) - 0.5) * 1.5 * U, y + (hash(j * 5 + tick * 11 % 89) - 0.5) * 1.5 * U]);
  c.strokeStyle = css(inkFor(i)); c.lineWidth = 13 * U; c.lineCap = c.lineJoin = 'round'; return stroke(c, pts, p);
}
const EARLY = 0.4;
const HEADSTART = 0.62;
/** Position of the ball: along the drawing first, then along the ground into the next sheet. */
function run(t) {
  const i = Math.min(4, Math.floor(t / LEN)), local = t - i * LEN;
  const go = inOut(seg(local, T.leave - 0.1, LEN)), p = inOut(seg(local, T.draw, T.drawn)) * 0.94 + 0.06 * smooth(T.drawn - 0.25, T.drawn, local);
  // the film opens mid-drawing, so the last sheet hands the ball straight into the first one
  return i === 4 ? { i, local, p, go: seg(go, 0, 0.55), next: HEADSTART * seg(go, 0.55, 1) } : { i, local, p: i ? p : lerp(HEADSTART, 1, p), go, next: 0 };
}
function paperSheet(c, i, x) {
  const e = torn(80 + mod(i, 5), 0, 2100, 20), path = (o) => { c.beginPath(); e.forEach(([a, b], k) => c[k ? 'lineTo' : 'moveTo'](x + b * U + o, a / 2100 * (H + 40) - 20)); c.lineTo(x + W + 60 * U, H + 20); c.lineTo(x + W + 60 * U, -20); c.closePath(); }, k = c.getTransform().a;
  c.save(); path(-9 * U); c.shadowColor = 'rgba(30,15,5,.4)'; c.shadowBlur = 40 * U * k; c.fillStyle = '#FFFDF7'; c.fill(); c.shadowColor = 'transparent'; path(0); c.fillStyle = css(papers[mod(i, 5)]); c.fill(); c.restore();
}

function words(c, i, t) {
  const s = sheets[i], col = inkFor(i), o = { max: (WIDE ? 132 : 128) * U, min: 26 * U, weight: 800, track: -0.036, lead: 1.02, lines: 4 }, out = T.leave;
  const label = { size: 31 * U, weight: 700, track: -0.005, color: col, alpha: 1 - smooth(out, out + 0.16, t) };
  const a = smooth(-0.2, 0, t); txt(c, i === 0 ? config.kicker : i === 4 ? '' : `${s.no} / ${sheets.length - 2}`, SAFE.l, SAFE.t + 30 * U, { ...label, alpha: label.alpha * a });
  if (s.kind === 'ask') {
    const cjk = /[\u3040-\u9fff]$/.test(config.question.trim()), full = config.question.trim() + (cjk ? '' : ' ') + config.highlight, L = fit(full, head.w, head.h, o), font = `${L.weight} ${L.size}px ${L.fam}`, tr = L.track * L.size;
    let left = [...config.highlight].length; const bars = []; // walk back from the last line to find the words that get the marker
    for (let r = L.lines.length - 1; r >= 0 && left > 0; r--) { const ch = [...L.lines[r].s], from = Math.max(0, ch.length - left); bars.unshift([r, measure(ch.slice(0, from).join(''), font, tr).w]); left -= ch.length + (cjk ? 0 : 1); }
    bars.forEach(([r, x], k) => swipe(c, head.x + x - 8 * U, head.y + L.size * 0.06 + r * L.lh, L.lines[r].w - x + 10 * U, L.size, outCubic(seg(t, 0.35 + k * 0.3, 0.75 + k * 0.3)) * (1 - smooth(out, out + 0.2, t)), marker, 30 + k));
    say(c, full, head, t + EARLY, { ...o, step: 0.012, color: col, out: out + EARLY });
  } else { say(c, s.title, head, t + 0.24, { ...o, color: col, out: out + 0.24 }); say(c, s.desc, foot, t - 0.3, { max: 47 * U, min: 20 * U, weight: 600, track: -0.015, lead: 1.22, lines: 3, color: col, out: out - 0.3 }); }
}

export default {
  duration: D, bpm: 120,
  async load() { for (const s of sheets) if (s.photo) s.im = await picture(s.photo); },
  draw(c, t) {
    const cam = camera(t), r = run(t), bump = ring(t, r.i * LEN + T.drawn, 30, 9) * 4 * U;
    c.save(); c.translate(-cam, bump);
    for (let i = -1; i <= 5; i++) if (i * W < cam + W + 80 * U && (i + 1) * W > cam - 80 * U) paperSheet(c, i, i * W);
    c.restore(); texture(c, 'paper', 0, 0, W, H, 0.5, 1.15 * U, -cam, 0);
    c.save(); c.translate(-cam, bump);
    for (const i of [r.i - 1, r.i]) if (i >= 0) { fills(c, i, t - i * LEN); line(c, i, i === r.i ? r.p : 1, t); c.save(); c.beginPath(); const e = tracks[i].end, q = i === r.i ? r.go : 1; c.moveTo(...e); c.lineTo(lerp(e[0], (i + 1) * W, q), ground); if (q > 0) c.stroke(); c.restore(); }
    let ahead = null; if (r.i === 4) { c.save(); c.translate(5 * W, 0); fills(c, 0, 0); if (r.next > 0) { ahead = line(c, 0, r.next, t); ahead = [ahead[0] + 5 * W, ahead[1]]; } c.restore(); }
    const e = tracks[r.i].end, tip = ahead || (r.go > 0 ? [lerp(e[0], (r.i + 1) * W, r.go), ground] : line(c, r.i, r.p, t)); // the rolling ball
    const rad = 27 * U, jump = hop(r.local, T.leave, T.leave + 0.42, 70 * U), x = tip[0], y = tip[1] - jump, spin = (x + tip[1]) / rad;
    const wrap = (dx) => { c.save(); c.translate(x + dx, y); disc(c, 0, 0, rad + 6 * U, inkFor(mod(Math.floor((x + dx) / W + 1e-6), 5))); disc(c, 0, 0, rad, '#FF5A2A'); c.rotate(spin); c.beginPath(); c.arc(0, 0, rad, -0.42, 0.42); c.arc(0, 0, rad, Math.PI - 0.42, Math.PI + 0.42); c.closePath(); c.fillStyle = '#FFFDF6'; c.fill(); c.restore(); };
    wrap(0); c.restore();
    words(c, r.i, r.local); if (r.local > LEN - EARLY) words(c, (r.i + 1) % 5, r.local - LEN); // the next words arrive while the camera is still moving
  },
  events: () => cues({ duration: D, seed: 44, sections: [
    { t: 0, style: 'ambient', root: 65.41, name: 'question' }, { t: 3, style: 'pulse', root: 65.41, name: 'steps' }, { t: 9, style: 'build', root: 58.27, name: 'play' }, { t: 12, style: 'drop', root: 65.41, name: 'yours' },
  ] }, (add) => {
    sheets.forEach((s, i) => {
      const at = i * LEN; add(at + T.draw, 'pen', 0.6, { dur: T.drawn - T.draw, pan: -0.4, to: 0.4 }); add(at + T.pan - 0.05, 'paper', 0.6, { dur: 0.55, pan: 0.5, to: -0.4 }); if (i) add(at, 'thud', 0.7);
      if (s.kind === 'ask') { add(0.35, 'marker', 0.8, { dur: 0.55, pan: -0.3, to: 0.3 }); add(1, 'pop', 0.7); }
      if (s.drawing === 'bubble' && !s.photo) [0, 1, 2].forEach((j) => add(at + 1.35 + j * 0.24, 'marker', 0.6, { dur: 0.28, p: 1 + j * 0.08, pan: -0.2, to: 0.2 }));
      if (s.drawing === 'cards' && !s.photo) { [0, 1, 2].forEach((j) => add(at + 0.85 + j * 0.25, 'pop', 0.7, { p: 0.85 + j * 0.15, pan: j * 0.4 - 0.4 })); add(at + 1.72, 'marker', 0.8, { dur: 0.25 }); }
      if (s.drawing === 'play' && !s.photo) { add(at + 1.25, 'click', 0.9); add(at + 1.25, 'pop', 0.7); }
      if (s.photo) add(at + 0.3, 'stamp', 0.8);
      if (s.kind === 'end') { add(at + 1.15, 'slam', 0.8); add(at + 1.15, 'glass', 0.6); }
      add(at + T.leave + 0.42, 'tap', 0.6, { pan: 0.4 });
    });
  }),
};
