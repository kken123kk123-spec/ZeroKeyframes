/** 02 · Street type. One wall, five posters. A printed ball lands on every beat and stamps the next row of type. */
import config from './config.js';
import {
  FONT, SAFE, SP, SPX, TAU, U, W, H, WIDE, clamp, css, cues, disc, fitWord, inkOn, inOut, layer, lerp, measure, mix, mod, move,
  paste, pieces, report, ring, seg, smooth, torn, txt,
} from './kit.js';

const D = 15, BEAT = 0.5, LEN = 3, SLAP = 0.22; // a new poster every six beats
const { ink, paper, accentA, accentB, extra } = config;
const looks = [ // sheet, type, second plate, ball
  { bg: accentA, fg: ink, plate: accentB, ball: accentB }, { bg: accentB, fg: ink, plate: paper, ball: accentA },
  { bg: ink, fg: paper, plate: accentB, ball: accentA }, { bg: extra, fg: accentA, plate: ink, ball: accentB }, { bg: paper, fg: ink, plate: accentB, ball: accentA },
];
const start = (i) => i * LEN;

/** One idea per row. Short words share a row. Chinese and Japanese are grouped by whole words, about three characters each. */
function rowsOf(s) {
  const text = String(s).trim(), most = WIDE ? 3 : 4, rows = [], cjk = /[\u3040-\u9fff\uac00-\ud7af]/.test(text), join = (a, b) => (cjk ? a + b : a.trim() + ' ' + b), size = (v) => [...v.trim().replace(/[，。！？、.!?]/g, '')].length;
  for (const w of pieces(text)) { const last = rows[rows.length - 1]; if (last && (size(last + w) <= (cjk ? 4 : 5) || size(w) < (cjk ? 2 : 3))) rows[rows.length - 1] = join(last, w); else rows.push(w); }
  while (rows.length > most) { let k = 0, best = 1e9; for (let i = 0; i < rows.length - 1; i++) { const n = size(rows[i] + rows[i + 1]); if (n < best) { best = n; k = i; } } rows.splice(k, 2, join(rows[k], rows[k + 1])); }
  return rows.map((r) => r.trim());
}
const posters = Array.from({ length: 5 }, (_, i) => rowsOf(config.beats[i % config.beats.length]));
const slot = (i, r) => start(i) + BEAT * r;
const headroom = 176 * U, box = { x: SAFE.l, y: SAFE.t + headroom, w: SAFE.w, h: SAFE.h - headroom };

/** Row heights always add up to the box: the row being stamped swells and the others give way. */
function layoutRows(i, t) {
  const n = posters[i].length, gap = 20 * U, w = [];
  for (let r = 0; r < n; r++) {
    const on = slot(i, r), relax = slot(i, r + 1) - 0.02, first = r === 0;
    let v = move(t, first ? 1.2 : 0, [on - 0.08, 2.0, SP.crisp], [relax, 1, SP.snappy]);
    v += 0.22 * Math.sin((t - start(i)) * TAU / 2 + r * 1.9) * smooth(slot(i, n), slot(i, n) + 0.5, t);
    if (first) for (let b = n; b < 6; b++) { const at = start(i) + b * BEAT; if (t > at) v -= 0.34 * Math.min(1, (t - at) * 14) * Math.exp(-(t - at) * 8) * Math.cos((t - at) * 16); }
    w.push(Math.max(0, v));
  }
  const shown = w.map((v) => clamp(v * 2)), room = box.h - gap * (shown.reduce((a, b) => a + b, 0) - 1), sum = w.reduce((a, b) => a + b, 0);
  let y = box.y;
  return w.map((v, r) => { const h = Math.max(0, room * v / sum), o = { y, h }; y += h + gap * (shown[r + 1] || 0); return o; });
}
function word(c, s, row, look, slip) {
  if (row.h < 9 * U) return;
  const draw = (g, l) => g.fillText(s, l, 0), w = box.w - 10 * U, h = row.h - 8 * U;
  c.fillStyle = css(look.plate); fitWord(c, s, box.x + 10 * U, row.y + h + slip, w, h, 900, draw); // the second plate prints slightly off
  c.fillStyle = css(look.fg); fitWord(c, s, box.x, row.y + h, w, h, 900, draw);
  report(c, s, box.x, row.y, box.x + box.w, row.y + row.h, `900 48px ${FONT.sans}`);
}
/** A printed screen that swells out of one corner on each new poster, then holds still like ink on paper. */
function dots(c, i, col, t) {
  const swell = 0.12 * Math.min(1, Math.max(0, t) * 14) * Math.exp(-Math.max(0, t) * 5) * (t < 0.9 ? 1 - smooth(0.6, 0.9, t) : 0), s = 96 * U, reach = Math.max(W, H) * 0.46, cx = i % 2 ? 0 : W, cy = H, ca = Math.cos(0.42), sa = Math.sin(0.42);
  c.fillStyle = css(col); c.beginPath();
  if (i % 2) { c.arc(cx, cy, Math.min(W, H) * (0.78 + swell), 0, TAU); c.fill(); return; } // every other poster gets one solid plate
  for (let u = -reach; u <= reach; u += s) for (let v = -reach; v <= reach; v += s) {
    const x = cx + u * ca - v * sa, y = cy + u * sa + v * ca; if (x < -s || x > W + s || y < -s || y > H + s) continue;
    const d = Math.hypot(u, v) / reach, r = s * 0.66 * clamp(1.0 - d + swell);
    if (r > 0.8 * U) { c.moveTo(x + r, y); c.arc(x, y, r, 0, TAU); }
  }
  c.fill();
}
/** The ball as a halftone print. Light comes from the upper left. */
function ball(c, b, look) {
  const { x, y, r, sq } = b, s = r / 4;
  c.save(); c.translate(x, y + r); c.scale(1 + sq * 0.22, 1 - sq * 0.26); c.translate(0, -r);
  disc(c, 8 * U, 9 * U, r, look.fg); disc(c, 0, 0, r, look.ball); c.beginPath(); c.arc(0, 0, r, 0, TAU); c.clip();
  c.fillStyle = css(ink); c.beginPath();
  for (let u = -8; u <= 8; u++) for (let v = -8; v <= 8; v++) { const p = (u * 0.92 - v * 0.38) * s, q = (u * 0.38 + v * 0.92) * s, k = s * 0.76 * clamp((p * 0.62 + q * 0.78) / r * 1.15 + 0.1); if (k > 0.4) { c.moveTo(p + k, q); c.arc(p, q, k, 0, TAU); } }
  c.fill(); c.fillStyle = css(paper); c.beginPath(); c.ellipse(-r * 0.42, -r * 0.48, r * 0.2, r * 0.12, -0.7, 0, TAU); c.fill(); c.restore();
}
const LANES = [0.86, 0.44, 0.72, 0.4, 0.6, 0.5];
function ballAt(i, t, rows) {
  const n = rows.length, q = (t - start(i)) / BEAT, k = Math.floor(q), p = q - k, r = 74 * U;
  const rest = (j) => rows[j > 0 && j < n ? j : 0].y - r + 4 * U, arc = 4 * p * (1 - p);
  const x = box.x + box.w * lerp(LANES[mod(k, 6)], LANES[mod(k + 1, 6)], p), y = lerp(rest(k), rest(k + 1), p) - 120 * U * arc;
  return { x: clamp(x, box.x + r, box.x + box.w - r - 10 * U), y: Math.max(y, SAFE.t + 20 * U), r, sq: Math.exp(-p * 8) - 0.35 * Math.exp(-(1 - p) * 9) };
}
function tape(c, y, angle, t, dir, bg, fg) {
  const h = 78 * U, size = 45 * U, line = config.crumbs.join('        ✦        ') + '        ✦        ', w = measure(line, `800 ${size}px ${FONT.sans}`, 0).w + 0.01;
  const laps = Math.max(1, Math.round(W * 1.6 / w)); // whole laps per film, so the tape meets itself at the loop
  c.save(); c.translate(W / 2, y); c.rotate(angle); const k = c.getTransform().a;
  c.shadowColor = 'rgba(0,0,0,.32)'; c.shadowBlur = 16 * U * k; c.shadowOffsetY = 7 * U * k; c.fillStyle = css(bg); c.fillRect(-W, -h / 2, W * 2, h); c.shadowColor = 'transparent';
  for (let x = -W - w + mod(dir * t / D * laps, 1) * w; x < W; x += w) txt(c, line, x, size * 0.36, { size, weight: 800, texture: true, color: fg });
  c.restore();
}
function poster(c, i, t) {
  const look = looks[i], rows = layoutRows(i, t), m = 80 * U, local = t - start(i);
  c.fillStyle = css(look.bg); c.fillRect(-m, -m, W + m * 2, H + m * 2); dots(c, i, mix(look.bg, look.plate, 0.36), local);
  posters[i].forEach((s, r) => word(c, s, rows[r], look, 8 * U));
  const label = { size: 32 * U, weight: 800, track: -0.01, color: look.fg };
  txt(c, config.handle, SAFE.l, SAFE.t + 30 * U, label); txt(c, `${i + 1}/5`, SAFE.r, SAFE.t + 30 * U, { ...label, align: 'right' });
  ball(c, ballAt(i, t, rows), look);
  if (i % 2 === 0) tape(c, (SAFE.b + H) / 2 + 14 * U, -0.035, t, -1, look.fg, look.bg);
}
/** The next poster is pasted over the last one, torn edge first. Its words never move, so they are safe on every frame. */
function slap(c, i, p, t) {
  const m = 80 * U, flat = i % 2 === 0, dir = i % 4 < 2 ? 1 : -1, span = (flat ? W : H) + m * 2, across = (flat ? H : W) + m * 2, slide = (1 - p) * span * dir, e = torn(40 + i, 0, across, 22);
  const edge = (inset) => { // local frame: x runs along the slide, y across it
    const q = new Path2D(), pt = (a, b) => (flat ? [a, b - m] : [b - m, a]), lead = dir > 0 ? -m : (flat ? W : H) + m;
    e.forEach(([b, a], k) => q[k ? 'lineTo' : 'moveTo'](...pt(lead + dir * (inset + 24 * U + a * U) + slide, b))); q.lineTo(...pt(lead + slide + dir * span * 1.2, across)); q.lineTo(...pt(lead + slide + dir * span * 1.2, 0)); q.closePath(); return q;
  };
  const e0 = layer('slap'), g = e0.c; g.save();
  g.fillStyle = '#FFFDF6'; g.fill(edge(-16 * U)); g.clip(edge(0)); poster(g, i, t); g.restore();
  const k = c.getTransform().a; c.save(); c.shadowColor = 'rgba(0,0,0,.5)'; c.shadowBlur = 60 * U * k; paste(c, e0); c.restore();
}

export default {
  duration: D, bpm: 120, widths: true,
  draw(c, t) {
    const i = Math.min(4, Math.floor(t / LEN)), local = t - start(i), hit = Math.exp(-local * 10), shake = ring(t, start(i), 42, 11) * 6 * U, end = start(i + 1);
    c.save(); c.translate(SAFE.cx + shake, SAFE.cy - shake * 0.6); c.scale(0.976 + 0.012 * hit, 0.976 + 0.012 * hit); c.translate(-SAFE.cx, -SAFE.cy);
    poster(c, i, t); c.restore();
    if (t > end - SLAP) { // laid out at the rest pose, so it lands without a jump
      const j = (i + 1) % 5; c.save(); c.translate(SAFE.cx, SAFE.cy); c.scale(0.988, 0.988); c.translate(-SAFE.cx, -SAFE.cy);
      slap(c, j, inOut(seg(t, end - SLAP, end)), j === 0 ? t - D : t); c.restore();
    }
  },
  events: () => cues({ duration: D, seed: 22, sections: [
    { t: 0, style: 'pulse', root: 49, name: 'stop' }, { t: 3, style: 'drop', root: 49, name: 'idea' }, { t: 9, style: 'build', root: 46.25, name: 'move' }, { t: 12, style: 'drop', root: 49, name: 'steal' },
  ] }, (add) => {
    for (let i = 0; i < 5; i++) {
      const n = posters[i].length;
      add(start(i + 1) - SLAP, 'rip', 0.75, { dur: 0.32, pan: i % 2 ? -0.5 : 0.5, to: 0 });
      for (let b = 0; b < 6; b++) { const at = start(i) + b * BEAT, pan = LANES[b] - 0.5; if (b < n) { add(at, b ? 'stamp' : 'slam', b ? 0.9 : 1, { p: 1 - b * 0.05, pan: pan * 0.5 }); add(at, 'thud', 0.55, { p: 1.1 }); } else add(at, 'pop', 0.5, { p: 0.9 + b * 0.04, pan }); }
      if (i) add(start(i), 'sub', 0.8);
    }
  }),
};
