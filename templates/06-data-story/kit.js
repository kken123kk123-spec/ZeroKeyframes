/**
 * kit.js: the film set every template is shot on.
 *
 * Same file in all eight templates (init copies one folder, so each folder has to stand alone).
 * You rarely need to edit it. Change words and colours in config.js, choreography in scene.js.
 *
 *   W, H        design size in px for the chosen shape (1080×1440, 1080×1920, 1920×1080, 1080×1080)
 *   SAFE        the box no app interface covers: { l, t, r, b, w, h, cx, cy }
 *   U           1 in a portrait safe box, smaller in short frames. Multiply sizes by it.
 *   WIDE        true when there is room for words beside the picture
 *   say()       fits any sentence, in any language, into a box and reports it to QA
 *   studio()    real 3D: rounded blocks, one ball, coloured floor, soft shadows, reflections
 *   glass()     liquid glass that bends whatever is already on the canvas
 *   boot()      wires a scene to window.seek(t), window.ZK and the cue sheet
 *
 * Everything is a pure function of t. Nothing here remembers the previous frame.
 */
import {
  ASPECT_PRESETS, SPRING_PRESETS as SP, clamp, ensureFontsReady, getSafeZone, lerp,
  mountSafeZoneOverlay, mulberry32, multiSpring, spring,
} from '/engine/core/index.js';

export { SP, clamp, lerp, mulberry32, spring };

// ───────────── frame and safe box ─────────────
const Q = new URLSearchParams(location.search);
export const RENDER = Q.has('render');
const preset = ASPECT_PRESETS[Q.get('aspect')] || ASPECT_PRESETS['3:4'];
export const PLATFORM = Q.get('platform') || preset.defaultPlatform;
export const [W, H] = preset.preview;
const zone = getSafeZone(PLATFORM);
export const SAFE = { l: W * zone.left, t: H * zone.top, r: W * (1 - zone.right), b: H * (1 - zone.bottom) };
Object.assign(SAFE, { w: SAFE.r - SAFE.l, h: SAFE.b - SAFE.t, cx: (SAFE.l + SAFE.r) / 2, cy: (SAFE.t + SAFE.b) / 2 });
export const U = Math.min(SAFE.w / 864, SAFE.h / 1036.8);
export const WIDE = SAFE.w > SAFE.h * 1.3;
export const TALL = H > W * 1.6;

// ───────────── time ─────────────
export const PI = Math.PI, TAU = PI * 2;
export const mod = (a, n) => ((a % n) + n) % n;
export const seg = (t, a, b) => clamp((t - a) / (b - a));
export const smooth = (a, b, x) => { const p = seg(x, a, b); return p * p * (3 - 2 * p); };
export const smoother = (a, b, x) => { const p = seg(x, a, b); return p * p * p * (p * (p * 6 - 15) + 10); };
export const outCubic = (p) => 1 - (1 - clamp(p)) ** 3;
export const inCubic = (p) => clamp(p) ** 3;
export const inOut = (p) => { p = clamp(p); return p < 0.5 ? 4 * p * p * p : 1 - (-2 * p + 2) ** 3 / 2; };
/** Extra springs on top of the engine presets: a playful one, a fast one and a slow camera. */
export const SPX = {
  bounce: { stiffness: 380, damping: 17, mass: 1 }, whip: { stiffness: 620, damping: 44, mass: 1 },
  glide: { stiffness: 60, damping: 15.5, mass: 1 }, slow: { stiffness: 26, damping: 10.2, mass: 1 },
};
/** move(t, start, [time, value, spring?], ...): one value travelling through several poses. */
export const move = (t, start, ...poses) =>
  multiSpring(t, [{ t: -1e9, v: start }, ...poses.map(([at, v, s]) => ({ t: at, v, spring: s }))], SP.apple);
/** Decaying wobble after an impact. */
export const ring = (t, at, freq = 22, decay = 7) => (t < at ? 0 : Math.exp(-(t - at) * decay) * Math.sin((t - at) * freq));
/** A finger press: down just before the beat, back up after it. */
export const press = (t, at, hold = 0.12) => move(t, 0, [at - 0.05, 1, SPX.whip], [at + hold, 0, SP.snappy]);
/** Height of a hop between two moments, 0 on the ground at both ends. */
export const hop = (t, a, b, h) => { const p = seg(t, a, b); return p > 0 && p < 1 ? 4 * h * p * (1 - p) : 0; };
/** Hands work on twelves while the camera stays at full rate. */
export const onTwelves = (t) => Math.floor(t * 12 + 1e-6) / 12;
export const hash = (n) => { const r = mulberry32((n * 7919 + 13) | 0); r(); return r(); };
export const jitter = (seed, t, amount) => (hash(seed * 131 + Math.floor(t * 12 + 1e-6)) - 0.5) * 2 * amount;

// ───────────── colour ─────────────
export const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const arr = (c) => (typeof c === 'string' ? hex(c) : c);
export const rgba = (c, a = 1) => { const [r, g, b] = arr(c); return `rgba(${Math.round(r)},${Math.round(g)},${Math.round(b)},${a})`; };
export const mix = (a, b, p) => { const x = arr(a), y = arr(b); return x.map((v, i) => lerp(v, y[i], clamp(p))); };
export const css = (c) => (typeof c === 'string' ? c : rgba(c));
export const linear = (c, k = 1) => arr(c).map((v) => (v / 255) ** 2.2 * k);
export const luma = (c) => { const [r, g, b] = linear(c); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
/** Black or white, whichever reads better on this colour. Lets creators pick any accent. */
export const inkOn = (c, dark = '#121114', light = '#FFFFFF') => (luma(c) > 0.3 ? dark : light);

// ───────────── type ─────────────
export const FONT = {
  sans: '"ZK-SFDisplay", "PingFang SC", "Hiragino Sans GB", "Noto Sans SC", "Microsoft YaHei", "Inter", sans-serif',
  mono: '"ZK-SFMono", "PingFang SC", "JetBrains Mono", "Menlo", "Noto Sans SC", monospace',
};
/** Real width axis of the system font: street posters stretch letters, never pixels. */
export const WIDTHS = Array.from({ length: 18 }, (_, i) => Math.round(30 * 5 ** (i / 17))); // 30% to 150%, in steps too small to see
const wide = (w) => `"ZKW${w}", ${FONT.sans}`;
async function loadFonts(needWidths) {
  await ensureFontsReady();
  const jobs = ['400', '700', '900'].flatMap((w) => [FONT.sans, FONT.mono].map((f) => document.fonts.load(`${w} 40px ${f}`, 'Aa永')));
  if (needWidths) {
    for (const w of WIDTHS) {
      const face = new FontFace('ZKW' + w, 'url("/__fonts__/SFNS.ttf") format("truetype"), local("SF Pro Display"), local("Inter")', { weight: '1 1000', stretch: w + '%' });
      jobs.push(face.load().then((f) => document.fonts.add(f)));
    }
  }
  await Promise.allSettled(jobs); // a missing system font falls back, it never stops the film
}
const ruler = document.createElement('canvas').getContext('2d'), rulerCache = new Map();
export function measure(s, font, track = 0) {
  const key = font + '|' + track + '|' + s;
  let m = rulerCache.get(key);
  if (!m) {
    ruler.font = font; ruler.letterSpacing = track + 'px';
    const r = ruler.measureText(s);
    m = { w: r.width - track, l: r.actualBoundingBoxLeft, r: r.actualBoundingBoxRight, a: r.actualBoundingBoxAscent, d: r.actualBoundingBoxDescent };
    rulerCache.set(key, m);
  }
  return m;
}

/** QA reads this list on every frame. Every readable word reports its real bounds. */
export const ledger = { on: true, mute: 0, rows: [] };
const view = { S: 1 };
export const scaleOf = (c) => { const m = c.getTransform(); return Math.hypot(m.a, m.b); };
export function report(c, s, x0, y0, x1, y1, font) {
  if (ledger.mute || c.globalAlpha <= 0.5) return;
  const m = c.getTransform(), k = view.S;
  const p = [[x0, y0], [x1, y0], [x0, y1], [x1, y1]].map(([a, b]) => [(m.a * a + m.c * b + m.e) / k, (m.b * a + m.d * b + m.f) / k]);
  const xs = p.map((v) => v[0]), ys = p.map((v) => v[1]);
  ledger.rows.push({ s, x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys), font });
}
/** One line of text. Pass texture:true only for type used as pattern (tape, tiny screens). */
export function txt(c, s, x, y, o = {}) {
  const { size = 30, weight = 600, fam = FONT.sans, align = 'left', color = '#fff', track = 0, alpha = 1, texture: pattern = false } = o;
  if (alpha <= 0.002 || !s) return 0;
  const font = `${weight} ${size}px ${fam}`, sp = track * size, m = measure(s, font, sp);
  const x0 = align === 'center' ? x - m.w / 2 : align === 'right' ? x - m.w : x;
  c.save();
  c.font = font; c.letterSpacing = sp.toFixed(3) + 'px'; c.textAlign = 'left'; c.textBaseline = 'alphabetic';
  c.globalAlpha *= clamp(alpha); c.fillStyle = css(color); c.fillText(s, x0, y);
  if (!pattern) report(c, s, x0 - m.l, y - m.a, x0 + m.r, y + m.d, font);
  c.restore();
  return m.w;
}
const CJK = /[\u3000-\u30ff\u3400-\u9fff\uac00-\ud7af\uff00-\uffef]/;
const words = globalThis.Intl?.Segmenter ? new Intl.Segmenter('zh', { granularity: 'word' }) : null;
const CLOSING = /^[，。！？、；：）》」』”’…·,.!?;:)\]]+$/;
/** Where a line may break: between words, and between whole words in Chinese and Japanese. Punctuation stays with its word. */
export function pieces(s) {
  const out = [];
  for (const word of String(s).split(/(\s+)/)) {
    if (!word) continue;
    if (/^\s+$/.test(word)) { if (out.length) out[out.length - 1] += ' '; continue; }
    if (!CJK.test(word)) { out.push(word); continue; }
    let first = true;
    for (const p of words ? Array.from(words.segment(word), (x) => x.segment) : [...word]) {
      if (!first && (CLOSING.test(p) || /[（《「『“‘]$/.test(out[out.length - 1]))) out[out.length - 1] += p; else out.push(p);
      first = false;
    }
  }
  return out;
}
const layouts = new Map();
/** Largest size at which the sentence fits the box. Returns { size, lh, h, lines: [{ s, w }] }. */
export function fit(s, w, h, o = {}) {
  const { max = 120, min = 18, weight = 800, fam = FONT.sans, track = -0.03, lead = 1.08, lines: most = 9 } = o;
  const key = [s, w, h, max, weight, fam, track, lead, most].join('|');
  let L = layouts.get(key);
  if (L) return L;
  const parts = pieces(s);
  const wrap = (size, limit = w) => {
    const font = `${weight} ${size}px ${fam}`, width = (v) => measure(v.trimEnd(), font, track * size).w, rows = [''];
    for (const p of parts) {
      const cur = rows[rows.length - 1];
      if (cur && width(cur + p) > limit) rows.push(p); else rows[rows.length - 1] = cur + p;
    }
    return rows.map((r) => ({ s: r.trimEnd(), w: width(r) }));
  };
  let lo = min, hi = max;
  const ok = (size) => { const r = wrap(size); return r.length <= most && r.every((l) => l.w <= w) && size * lead * r.length <= h * 1.001; };
  if (ok(hi)) lo = hi; else for (let i = 0; i < 18; i++) { const m = (lo + hi) / 2; if (ok(m)) lo = m; else hi = m; }
  const size = Math.floor(lo * 4) / 4; let rows = wrap(size);
  if (rows.length > 1) { // even out the lines, so no word is left alone on the last one
    let a = w * 0.4, b = w; const n = rows.length;
    for (let i = 0; i < 12; i++) { const m = (a + b) / 2, r = wrap(size, m); if (r.length <= n && r.every((l) => l.w <= m)) b = m; else a = m; }
    rows = wrap(size, b);
  }
  L = { size, lh: size * lead, h: size * lead * rows.length, lines: rows, weight, fam, track, w: Math.max(...rows.map((r) => r.w)) };
  layouts.set(key, L);
  return L;
}
/**
 * say(c, sentence, box, t, options): fits, wraps, animates and reports a sentence.
 * box = { x, y, w, h }. t is local time, words spring up one after another from t = 0.
 * out = local time at which they leave again.
 */
export function say(c, s, box, t, o = {}) {
  if (!s) return null;
  const { align = 'left', valign = 'top', color = '#fff', step = 0.045, rise = 0.42, spring: sp = SP.snappy, out = 1e9 } = o;
  const L = fit(s, box.w, box.h, o), font = `${L.weight} ${L.size}px ${L.fam}`;
  let y = box.y + (valign === 'middle' ? (box.h - L.h) / 2 : valign === 'bottom' ? box.h - L.h : 0) + L.size * 0.86, n = 0;
  for (const row of L.lines) {
    let x = align === 'center' ? box.x + (box.w - row.w) / 2 : align === 'right' ? box.x + box.w - row.w : box.x, before = '';
    for (const p of pieces(row.s)) {
      const p0 = spring(t - n * step, sp), gone = smooth(out + n * 0.02, out + 0.22 + n * 0.02, t);
      const dx = measure(before, font, L.track * L.size).w + (before ? L.track * L.size : 0);
      txt(c, p.trimEnd(), x + dx, y + (1 - p0) * L.size * rise - gone * L.size * 0.25, { ...L, color, alpha: clamp(p0 * 1.25) * (1 - gone) });
      before += p; n++;
    }
    y += L.lh;
  }
  return L;
}
/** typed(c, sentence, box, count, options): the first `count` characters, set as if all were there. Returns the caret. */
export function typed(c, s, box, count, o = {}) {
  const L = fit(s, box.w, box.h, o), { color = '#fff', align = 'left', valign = 'middle' } = o;
  let y = box.y + (valign === 'middle' ? (box.h - L.h) / 2 : 0) + L.size * 0.86, left = count, caret = null;
  for (const row of L.lines) {
    const x = align === 'center' ? box.x + (box.w - row.w) / 2 : box.x, part = [...row.s].slice(0, Math.max(0, Math.floor(left))).join('');
    if (!caret || part) caret = { x: x + txt(c, part, x, y, { ...L, color }), y, size: L.size };
    left -= [...row.s].length + 1; y += L.lh;
  }
  return caret;
}
/** Fill an exact box with one word by driving the font's width axis. paint(ctx, x) draws at size h. */
export function fitWord(c, s, x, y, w, h, weight, paint) {
  if (h < 1 || w < 1) return;
  const probe = `${weight} 200px ${wide(WIDTHS[12])}`, tallest = CJK.test(s) ? measure(s, probe).a + measure(s, probe).d : measure('H', probe).a;
  const size = h / (tallest / 200), drop = CJK.test(s) ? measure(s, probe).d / 200 * size : 0;
  let best = null;
  for (const wd of WIDTHS) {
    const m = measure(s, `${weight} 200px ${wide(wd)}`), ink = (m.l + m.r) / 200 * size, r = w / ink;
    if (!best || Math.abs(Math.log(r)) < Math.abs(Math.log(best.r))) best = { wd, r, l: m.l / 200 * size };
  }
  c.save(); c.translate(x, y - drop); c.scale(best.r, 1);
  c.font = `${weight} ${size}px ${wide(best.wd)}`; c.textBaseline = 'alphabetic'; c.textAlign = 'left'; c.letterSpacing = '0px';
  paint(c, best.l);
  c.restore();
}

// ───────────── shapes ─────────────
/** Continuous-curvature corner, a true capsule at full radius. */
export function sq(c, x, y, w, h, r, cont = 1.52) {
  const m = Math.min(w, h) / 2; r = clamp(r, 0, m);
  if (r < 0.01) { c.rect(x, y, w, h); return; }
  const s = Math.min(r * cont, m), k = Math.max(0, (2.3431 * r - s) / 3);
  c.moveTo(x + s, y); c.lineTo(x + w - s, y); c.bezierCurveTo(x + w - k, y, x + w, y + k, x + w, y + s);
  c.lineTo(x + w, y + h - s); c.bezierCurveTo(x + w, y + h - k, x + w - k, y + h, x + w - s, y + h);
  c.lineTo(x + s, y + h); c.bezierCurveTo(x + k, y + h, x, y + h - k, x, y + h - s);
  c.lineTo(x, y + s); c.bezierCurveTo(x, y + k, x + k, y, x + s, y); c.closePath();
}
export const fillSq = (c, x, y, w, h, r, col) => { c.beginPath(); sq(c, x, y, w, h, r); c.fillStyle = typeof col === 'object' && !Array.isArray(col) ? col : css(col); c.fill(); };
/** Soft elevation. Blur is in design px, so a 4K master looks like the preview. */
export function shadowSq(c, x, y, w, h, r, blur, dy, col) {
  const k = scaleOf(c);
  c.save(); c.shadowColor = col; c.shadowBlur = blur * k; c.shadowOffsetY = (dy + 6000) * k; c.shadowOffsetX = 0;
  c.beginPath(); sq(c, x, y - 6000, w, h, r); c.fillStyle = '#000'; c.fill(); c.restore();
}
export function disc(c, x, y, r, col) { c.beginPath(); c.arc(x, y, Math.max(0, r), 0, TAU); c.fillStyle = typeof col === 'object' && !Array.isArray(col) ? col : css(col); c.fill(); }
/** Radial light. Several stops of a gaussian, so it never bands or shows an edge. */
export function glow(c, x, y, r, col, a = 1, mode = 'lighter') {
  if (a <= 0.003 || r < 1) return;
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  for (let i = 0; i <= 12; i++) { const q = i / 12; g.addColorStop(q, rgba(col, (Math.exp(-q * q * 4.2) * (1 - q ** 6) * a).toFixed(4))); }
  c.save(); c.globalCompositeOperation = mode; c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); c.restore();
}
/** Draw the first p of a polyline by length and return the pen position. */
export function stroke(c, pts, p, close) {
  if (p <= 0 || pts.length < 2) return pts[0];
  let total = 0; const d = [0];
  for (let i = 1; i < pts.length; i++) { total += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); d.push(total); }
  const stop = total * clamp(p); let e = pts[0];
  c.beginPath(); c.moveTo(e[0], e[1]);
  for (let i = 1; i < pts.length; i++) {
    if (d[i] <= stop) { e = pts[i]; c.lineTo(e[0], e[1]); continue; }
    const f = (stop - d[i - 1]) / (d[i] - d[i - 1] || 1);
    e = [lerp(pts[i - 1][0], pts[i][0], f), lerp(pts[i - 1][1], pts[i][1], f)]; c.lineTo(e[0], e[1]); break;
  }
  if (close && p >= 1) c.closePath();
  c.stroke(); return e;
}
export const bezier = (a, b, c, d, n = 40) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, u = 1 - t; return [0, 1].map((k) => u * u * u * a[k] + 3 * u * u * t * b[k] + 3 * u * t * t * c[k] + t * t * t * d[k]); });
export function pointer(c, x, y, down = 0, size = 1) {
  c.save(); c.translate(x, y); c.scale(size * 1.9 * (1 - down * 0.14), size * 1.9 * (1 - down * 0.14)); c.beginPath();
  [[0, 0], [0, 25.5], [5.9, 20.1], [9.7, 29], [14, 27.2], [10.2, 18.5], [18.2, 18.2]].forEach(([a, b], i) => (i ? c.lineTo(a, b) : c.moveTo(a, b)));
  c.closePath(); const k = scaleOf(c);
  c.shadowColor = 'rgba(0,0,0,.34)'; c.shadowBlur = 6 * k; c.shadowOffsetY = 3 * k; c.lineJoin = 'round'; c.lineWidth = 3.4; c.strokeStyle = '#fff'; c.stroke();
  c.shadowColor = 'transparent'; c.fillStyle = '#0D0D0F'; c.fill(); c.restore();
}

// ───────────── surfaces ─────────────
const sheets = {};
/** Reusable offscreen canvas, wiped on every call. */
export function off(name, w, h) {
  w = Math.max(1, Math.round(w)); h = Math.max(1, Math.round(h));
  let e = sheets[name];
  if (!e) { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; e = sheets[name] = { cv, c: cv.getContext('2d') }; }
  if (e.cv.width !== w || e.cv.height !== h) { e.cv.width = w; e.cv.height = h; }
  const c = e.c; c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; c.filter = 'none'; c.shadowColor = 'transparent'; c.clearRect(0, 0, w, h);
  return e;
}
/** Offscreen canvas the size of the frame, already scaled to design px. */
export function layer(name, k = view.S) { const e = off(name, W * k, H * k); e.c.setTransform(k, 0, 0, k, 0, 0); return e; }
export const paste = (c, e, x = 0, y = 0, w = W, h = H) => c.drawImage(e.cv || e, x, y, w, h);
let grains;
function grain() {
  if (grains) return grains;
  const make = (seed, fn) => { const n = 512, cv = document.createElement('canvas'); cv.width = cv.height = n; const g = cv.getContext('2d'), d = g.createImageData(n, n); fn(d.data, mulberry32(seed), n); g.putImageData(d, 0, 0); return cv; };
  const noise = (octaves, base, depth) => (d, r, n) => {
    const v = new Float32Array(n * n);
    for (const [s, a] of octaves) {
      const m = n / s, g = Float32Array.from({ length: m * m }, () => r() - 0.5);
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        const x0 = Math.floor(x / s), y0 = Math.floor(y / s), x1 = (x0 + 1) % m, y1 = (y0 + 1) % m, u = x / s - x0, w = y / s - y0;
        v[y * n + x] += a * lerp(lerp(g[y0 * m + x0], g[y0 * m + x1], u), lerp(g[y1 * m + x0], g[y1 * m + x1], u), w);
      }
    }
    for (let i = 0; i < n * n; i++) { d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = base + v[i] * depth; d[i * 4 + 3] = 255; }
  };
  return (grains = {
    paper: make(21, noise([[4, 0.5], [16, 0.3], [2, 0.6], [1, 0.7], [64, 0.25]], 238, 46)),
    wall: make(33, noise([[64, 1], [32, 0.6], [8, 0.4], [2, 0.5], [1, 0.5]], 214, 74)),
  });
}
/** Lay paper fibre or plaster over whatever has been drawn. */
export function texture(c, kind, x, y, w, h, alpha, scale = 1, ox = 0, oy = 0) {
  c.save(); const p = c.createPattern(grain()[kind], 'repeat'); p.setTransform(new DOMMatrix([scale, 0, 0, scale, ox, oy]));
  c.globalAlpha *= alpha; c.globalCompositeOperation = 'multiply'; c.fillStyle = p; c.fillRect(x, y, w, h); c.restore();
}
/** Cut paper: pale core along the edge, contact shadow, fibre. path(ctx) outlines the piece. */
export function cut(c, path, col, o = {}) {
  const { edge = 7, blur = 16, dy = 9, dark = 0.34, fibre = 0.85, seed = 0, core = '#FFFDF7' } = o, k = scaleOf(c);
  c.save(); c.beginPath(); path(c); c.lineJoin = 'round';
  c.shadowColor = `rgba(40,25,10,${dark})`; c.shadowBlur = blur * k; c.shadowOffsetY = dy * k;
  if (edge) { c.lineWidth = edge * 2; c.strokeStyle = core; c.stroke(); c.shadowColor = 'transparent'; }
  c.fillStyle = css(col); c.fill(); c.shadowColor = 'transparent';
  if (fibre) { c.clip(); const b = o.box || [-900, -900, 1800, 1800]; texture(c, 'paper', ...b, fibre, 0.9, seed * 37, seed * 61); }
  c.restore();
}
const tears = new Map();
/** A torn edge, stable for its seed: [[x, y], ...] */
export function torn(seed, x0, x1, amp = 8) {
  const key = [seed, x0, x1, amp].join(); let p = tears.get(key); if (p) return p;
  const r = mulberry32(seed); p = []; let a = 0, b = 0;
  for (let x = x0; x <= x1; x += 7) { a = a * 0.72 + (r() - 0.5) * amp; b = b * 0.95 + (r() - 0.5) * amp * 0.7; p.push([x, a + b]); }
  tears.set(key, p); return p;
}

// ───────────── WebGL2 ─────────────
const GL_MAX = 9e6; // pixels per pass, so a supersampled 4K master stays quick on a software renderer
const gpu = { cv: null, gl: null, progs: {}, tex: {} };
function context() {
  if (gpu.gl) return gpu.gl;
  gpu.cv = document.createElement('canvas');
  const gl = (gpu.gl = gpu.cv.getContext('webgl2', { alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: true, antialias: false }));
  if (!gl) throw new Error('This template needs WebGL2. Use a current Chrome or Chromium.');
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  return gl;
}
/** shade(name, fragment source, w, h, uniforms, textures): one full-screen pass. Returns its canvas. */
export function shade(name, source, w, h, uniforms = {}, textures = {}) {
  const gl = context();
  let P = gpu.progs[name];
  if (!P) {
    const p = gl.createProgram();
    for (const [type, s] of [[gl.VERTEX_SHADER, '#version 300 es\nlayout(location=0) in vec2 a;void main(){gl_Position=vec4(a,0.,1.);}'], [gl.FRAGMENT_SHADER, '#version 300 es\nprecision highp float;precision highp int;out vec4 O;uniform vec2 uRes;\n' + source]]) {
      const sh = gl.createShader(type); gl.shaderSource(sh, s); gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(name + ' shader: ' + gl.getShaderInfoLog(sh));
      gl.attachShader(p, sh);
    }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(name + ' shader: ' + gl.getProgramInfoLog(p));
    const u = {};
    for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const a = gl.getActiveUniform(p, i); u[a.name.replace('[0]', '')] = { at: gl.getUniformLocation(p, a.name), type: a.type }; }
    P = gpu.progs[name] = { p, u };
  }
  w = Math.max(1, Math.round(w)); h = Math.max(1, Math.round(h));
  if (gpu.cv.width !== w || gpu.cv.height !== h) { gpu.cv.width = w; gpu.cv.height = h; }
  gl.viewport(0, 0, w, h); gl.useProgram(P.p); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
  let unit = 0;
  for (const [k, v] of Object.entries(textures)) {
    if (!P.u[k] || !v) continue;
    const key = name + k, T = gpu.tex[key] || (gpu.tex[key] = { t: gl.createTexture() });
    gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, T.t);
    if (!v.key || T.key !== v.key) { // give a still image a key and it uploads once
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, v.cv);
      if (v.mip) gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, v.mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      T.key = v.key;
    }
    gl.uniform1i(P.u[k].at, unit++);
  }
  for (const [k, v] of Object.entries({ uRes: [w, h], ...uniforms })) {
    const q = P.u[k]; if (!q) continue; const a = Array.isArray(v) ? v.flat() : [v];
    if (q.type === gl.FLOAT) gl.uniform1fv(q.at, a); else if (q.type === gl.FLOAT_VEC2) gl.uniform2fv(q.at, a); else if (q.type === gl.FLOAT_VEC3) gl.uniform3fv(q.at, a); else if (q.type === gl.FLOAT_VEC4) gl.uniform4fv(q.at, a);
  }
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  return gpu.cv;
}
/** Pixels per design px for a full-frame pass. */
export const glScale = () => Math.min(view.S, Math.sqrt(GL_MAX / (W * H)));

/** Shared GLSL: photographic softboxes, tone curve, pinhole camera. */
export const GLSL = `
uniform float uPx,uF,uEnv,uEnvG; uniform vec2 uPP; uniform vec3 uTgt; uniform vec4 uCam; uniform vec3 uKey,uFill;
mat2 R(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
float sat(float x){return clamp(x,0.,1.);}
float box3(vec3 p,vec3 b,float r){vec3 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-r;}
vec3 tone(vec3 x){x=max(x,0.)*1.12;x=(x*(2.51*x+.03))/(x*(2.43*x+.59)+.14);return pow(clamp(x,0.,1.),vec3(1./2.2));}
float win(float x,float w,float s){return smoothstep(w+s,w-s,abs(x));}
void camera(vec2 px,out vec3 ro,out vec3 rd){
  float y=uCam.x,p=uCam.y; vec3 b=vec3(sin(y)*cos(p),sin(p),cos(y)*cos(p)),r=vec3(cos(y),0.,-sin(y)),u=cross(b,r);
  ro=uTgt+b*uCam.z; vec2 q=R(uCam.w)*((px-uPP)*vec2(1.,-1.)); rd=normalize(r*q.x+u*q.y-b*uF);
}
vec3 env(vec3 d){
  d.xz=R(uEnv)*d.xz; float a=atan(d.x,d.z),e=asin(clamp(d.y,-1.,1.)); vec3 c=vec3(.012);
  c+=uKey*5.5*win(a-.75,.16,.03)*win(e-.12,.62,.05)+uKey*2.2*win(a-1.25,.07,.02)*win(e-.12,.62,.05);
  c+=uFill*2.4*win(a+1.05,.34,.06)*win(e-.05,.45,.08)+uKey*1.6*smoothstep(.72,.93,d.y)+uFill*.8*win(abs(a)-2.7,.2,.1)*win(e,.8,.2);
  return c*uEnvG;
}
`;
/** The same camera on the CPU: project([x, y, z]) → [screen x, screen y, px per unit]. */
export function lens({ yaw = 0, pitch = 0.5, dist = 12, roll = 0, target = [0, 0, 0], F = 1800, cx = SAFE.cx, cy = SAFE.cy }) {
  const cp = Math.cos(pitch), sp = Math.sin(pitch), cy0 = Math.cos(yaw), sy = Math.sin(yaw);
  const B = [sy * cp, sp, cy0 * cp], Rt = [cy0, 0, -sy], Up = [B[1] * Rt[2] - B[2] * Rt[1], B[2] * Rt[0] - B[0] * Rt[2], B[0] * Rt[1] - B[1] * Rt[0]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cr = Math.cos(roll), sr = Math.sin(roll);
  const project = (p) => {
    const v = [0, 1, 2].map((i) => p[i] - target[i] - B[i] * dist), d = -dot(v, B), k = F / d, x = dot(v, Rt) * k, y = dot(v, Up) * k;
    return [cx + cr * x - sr * y, cy - (sr * x + cr * y), k];
  };
  return { project, uniforms: { uF: F, uPP: [cx, cy], uTgt: target, uCam: [yaw, pitch, dist, roll] } };
}

/** paint(t, room, [{ at, x, z, c }]): colour that bursts from a point and floods the whole room. Spread the result into studio(). */
export function paint(t, room, washes) {
  let floor = room, fog = room; const floods = [];
  for (const w of washes) {
    const p = seg(t, w.at, w.at + 1.3); if (p <= 0) continue;
    fog = mix(fog, w.c, smooth(w.at + 0.12, w.at + 0.85, t));
    if (p >= 1) { floor = w.c; floods.length = 0; } else floods.push({ x: w.x, z: w.z, r: 15 * outCubic(p) ** 1.25 + 900 * p ** 7, c: w.c, edge: 0.7 }); // the last stretch runs past the horizon
  }
  return { floor, fog, floods: floods.slice(-4) };
}

const MAXB = 14;
const STUDIO = GLSL + `
uniform float uN,uRefl,uFloorY,uFlat,uFade,uAA,uTopN,uSoft; uniform vec4 uP[${MAXB}],uS[${MAXB}],uC[${MAXB}],uE[${MAXB}];
uniform vec4 uBall; uniform vec3 uBallC,uBallE,uFloorC,uSun,uSunC,uSky,uFogC; uniform vec4 uFl[4]; uniform vec3 uFlC[4]; uniform vec4 uFT; uniform float uFTk,uFog,uSpot;
uniform sampler2D uTop,uFloorT;
struct Hit{float t;int id;vec3 n,l;};
// Blocks: exact slab test, then a few sphere steps only for the rounded corners.
void blocks(vec3 ro,vec3 rd,inout Hit h,int skip){
  for(int i=0;i<${MAXB};i++){ if(float(i)>=uN)break; if(i==skip)continue; vec4 P=uP[i],S=uS[i]; vec3 o=ro-P.xyz,d=rd; if(P.w!=0.){o.xz=R(-P.w)*o.xz;d.xz=R(-P.w)*d.xz;}
    vec3 m=1./(d+vec3(1e-7)),k=abs(m)*S.xyz,a=-m*o-k,b=-m*o+k; float tn=max(max(a.x,a.y),a.z),tf=min(min(b.x,b.y),b.z); if(tn>tf||tf<0.||tn>h.t)continue;
    float t=max(tn,0.); vec3 p=o+d*t; float e=1.; for(int j=0;j<9;j++){ e=box3(p,S.xyz,S.w); if(e<.0012)break; t+=e; p=o+d*t; if(t>tf)break; }
    if(e<.004&&t<h.t){ vec3 q=abs(p)-S.xyz+S.w,g=max(q,0.); if(dot(g,g)<1e-8)g=step(q.yzx,q)*step(q.zxy,q); vec3 n=normalize(sign(p)*g); if(P.w!=0.)n.xz=R(P.w)*n.xz; h.t=t;h.id=i;h.n=n;h.l=p; } }
}
Hit trace(vec3 ro,vec3 rd,int skip){
  Hit h=Hit(1e5,-1,vec3(0.,1.,0.),vec3(0.)); if(rd.y<-1e-4){ float t=(uFloorY-ro.y)/rd.y; if(t>0.){h.t=t;h.id=100;} }
  blocks(ro,rd,h,skip);
  if(uBall.w>0.&&skip!=101){ vec3 o=ro-uBall.xyz; float b=dot(o,rd),c=dot(o,o)-uBall.w*uBall.w,q=b*b-c; if(q>0.){ float t=-b-sqrt(q); if(t>0.&&t<h.t){h.t=t;h.id=101;h.n=(o+rd*t)/uBall.w;h.l=h.n;} } }
  return h;
}
// How much of a soft light each block hides: distance from the ray to the block, over a penumbra that widens with distance.
float shadow(vec3 p,vec3 l,int self){
  float s=1.;
  for(int i=0;i<${MAXB};i++){ if(float(i)>=uN)break; if(i==self)continue; vec4 P=uP[i],S=uS[i]; vec3 o=p-P.xyz,d=l; if(P.w!=0.){o.xz=R(-P.w)*o.xz;d.xz=R(-P.w)*d.xz;}
    vec3 m=1./(d+vec3(1e-7)),k=abs(m)*S.xyz,a=-m*o-k,b=-m*o+k; float tn=max(max(a.x,a.y),a.z),tf=min(min(b.x,b.y),b.z),t=(tn+tf)*.5; if(t<=0.)continue;
    vec3 q=abs(o+d*t)-S.xyz; float e=tn<tf?-(tf-tn)*.5:length(max(q,0.)),w=.015+t*uSoft; s*=smoothstep(-w,w,e); }
  if(uBall.w>0.&&self!=101){ vec3 o=uBall.xyz-p; float t=dot(o,l); if(t>0.){ float e=length(o-l*t)-uBall.w,w=.02+t*uSoft; s*=smoothstep(-w,w,e);} }
  return s;
}
float contact(vec3 p,vec3 n,int self){
  float s=1.; vec3 q=p+n*.12;
  for(int i=0;i<${MAXB};i++){ if(float(i)>=uN)break; if(i==self)continue; vec3 o=q-uP[i].xyz; if(uP[i].w!=0.)o.xz=R(-uP[i].w)*o.xz; float d=max(box3(o,uS[i].xyz,uS[i].w),0.); s*=1.-.62*exp(-d*3.4); }
  if(uBall.w>0.&&self!=101){ vec3 o=uBall.xyz-p; float d=length(o); s*=1.-.9*sat(dot(n,o)/d)*uBall.w*uBall.w/(d*d); }
  return s;
}
vec3 backdrop(vec3 rd){ return uFogC*(1.+.9*exp(-pow(max(rd.y+.02,0.)*3.2,2.))*uSpot); }
vec3 surface(vec3 ro,vec3 rd,Hit h,out float mirror){
  mirror=0.; if(h.id<0)return backdrop(rd);
  vec3 p=ro+rd*h.t,n=h.n,alb,emi=vec3(0.); float gloss=.5,flatK=0.; vec3 flatC=vec3(0.);
  if(h.id==100){ alb=uFloorC; float d=0.;
    for(int i=0;i<4;i++){ vec4 f=uFl[i]; if(f.z<=0.)continue; d=length(p.xz-f.xy); alb=mix(alb,uFlC[i],smoothstep(f.z,f.z-f.w,d)); emi+=uFlC[i]*.45*exp(-pow((d-f.z+f.w*.5)/(f.w*.8),2.))*step(d,f.z+f.w)*sat(1.-f.z/26.); }
    if(uFTk>0.){ vec2 u=(p.xz-uFT.xy)/uFT.zw; if(u.x>0.&&u.x<1.&&u.y>0.&&u.y<1.){ float fp=h.t/(uF*uPx); vec4 k=textureGrad(uFloorT,u,vec2(fp/uFT.z,0.),vec2(0.,fp/uFT.w/max(-rd.y,.12)))*uFTk; alb=alb*(1.-k.a)+pow(max(k.rgb/max(k.a,.001),0.),vec3(2.2))*k.a; } }
    gloss=uRefl; mirror=uRefl*(.10+.90*pow(sat(1.+rd.y),4.)); }
  else if(h.id==101){ alb=uBallC; gloss=1.; emi=uBallE*(.35+.65*pow(sat(dot(n,-rd)),1.5)); }
  else { alb=uC[h.id].rgb; gloss=uC[h.id].a; emi=uE[h.id].rgb; float k=uE[h.id].a;
    if(k>=0.){ vec3 b=uS[h.id].xyz; vec2 u=h.l.xz/b.xz*.5+.5; float up=smoothstep(.90,.99,n.y)*step(b.y-uS[h.id].w-.002,h.l.y); if(up>0.){ float fp=h.t/(uF*uPx),gx=fp/b.x*.5/uTopN,gy=fp/b.z*.5/uTopN/max(-rd.y,.2); vec2 c=vec2(mod(k,uTopN),floor(k/uTopN+.001));
      vec4 tx=textureGrad(uTop,(c+clamp(u,.003,.997))/uTopN,vec2(gx,0.),vec2(0.,gy)); alb=mix(alb,pow(tx.rgb,vec3(2.2)),up*tx.a); flatK=up*tx.a*uFlat; flatC=pow(tx.rgb,vec3(2.2)); } } }
  float nl=max(dot(n,uSun),0.),sh=nl>0.?shadow(p+n*.004,uSun,h.id):0.,ao=contact(p,n,h.id); if(h.id<100)ao*=mix(.5,1.,smoothstep(-1.,-.1,h.l.y/uS[h.id].y));
  vec3 c=alb*(uSunC*nl*sh+uSky*(.55+.45*n.y)*ao)+emi;
  if(uBall.w>0.&&h.id!=101&&uBallE.r+uBallE.g+uBallE.b>0.){ vec3 L=uBall.xyz-p; float d2=dot(L,L),k=max(dot(n,L)/sqrt(d2),0.); c+=(alb+.05*gloss)*uBallE*k*6.*uBall.w*uBall.w/(.35+d2)*mix(.4,1.,ao); } vec3 r=reflect(rd,n); float F=.04+.96*pow(sat(1.-dot(n,-rd)),5.);
  if(h.id!=100){ c+=env(r)*F*gloss*mix(.35,1.,ao); c+=uSunC*pow(max(dot(r,uSun),0.),90.)*sh*.5*gloss; }
  c=mix(c,flatC*.93,flatK);
  float fog=1.-exp(-max(h.t-uCam.z,0.)*uFog); return mix(c,backdrop(rd),fog*fog);
}
// One loop for the bounce and one for the samples: the compiler then sees each function once, and the page opens fast.
vec3 render(vec2 px){
  vec3 ro,rd,c=vec3(0.); camera(px,ro,rd); float w=1.;
  for(int b=0;b<2;b++){
    Hit h=trace(ro,rd,-1); float m; vec3 q=surface(ro,rd,h,m);
    if(b==1){ if(h.id<0)q=q*.4+env(rd)*.05; w*=exp(-(h.id<0?0.:h.t)*uFade); c=mix(c,q,w); break; }
    c=q; if(m<=.004)break; w=m*exp(-max(h.t-uCam.z,0.)*uFog*2.); ro=ro+rd*h.t+h.n*.002; rd=reflect(rd,h.n);
  }
  return tone(c);
}
void main(){
  vec2 p=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y)/uPx; float s=.25/uPx; vec3 c=vec3(0.); int n=uAA>3.?4:2;
  for(int i=0;i<n;i++){ vec2 o=n==2?(i==0?vec2(-1.):vec2(1.)):i==0?vec2(-.5,-1.5):i==1?vec2(1.5,-.5):i==2?vec2(.5,1.5):vec2(-1.5,.5); c+=render(p+o*s); }
  O=vec4(c/float(n),1.);
}`;
/**
 * studio(c, { cam, blocks, ball, floor, floods, sun, ... }): draws a lit 3D set onto the canvas.
 * blocks: [{ p: [x,y,z], s: [half w, half h, half d], r: corner, c: colour, yaw, gloss, glow: colour, glowK, top: cell }]
 * ball:   { p, r, c, glow: colour, glowK } one sphere. With glow it also lights the set around it.
 * floods: [{ x, z, r: radius, c: colour, edge }] coloured light spreading over the floor from a point.
 * tops:   { cv, n } a canvas split into n × n cells, printed on the top faces.
 */
export function studio(c, o) {
  const cam = lens(o.cam), px = glScale(), b = o.blocks || [], pad = (a, n, v) => [...a, ...Array(Math.max(0, n - a.length)).fill(v)], fl = o.floods || [];
  if (b.length > MAXB) throw new Error(`studio() holds ${MAXB} blocks, got ${b.length}`);
  const sun = o.sun || [-0.45, 1, 0.5], sl = Math.hypot(...sun), blank = off('blank', 2, 2);
  const cv = shade('studio', STUDIO, W * px, H * px, {
    ...cam.uniforms, uPx: px, uAA: view.S >= 1.6 ? 2 : 4, uN: b.length, uEnv: o.env ?? 0.4, uEnvG: o.envGain ?? 1, uKey: o.key || [1, 0.96, 0.9], uFill: o.fill || [0.5, 0.6, 0.95],
    uP: pad(b.map((q) => [...q.p, q.yaw || 0]), MAXB, [0, -99, 0, 0]), uS: pad(b.map((q) => [...q.s, Math.min(q.r ?? 0.1, ...q.s)]), MAXB, [0.1, 0.1, 0.1, 0]),
    uC: pad(b.map((q) => [...linear(q.c), q.gloss ?? 1]), MAXB, [0, 0, 0, 0]), uE: pad(b.map((q) => [...linear(q.glow || '#000000', q.glowK ?? 1), q.top ?? -1]), MAXB, [0, 0, 0, -1]),
    uBall: o.ball ? [...o.ball.p, o.ball.r] : [0, 0, 0, 0], uBallC: linear(o.ball?.c || '#ffffff'), uBallE: linear(o.ball?.glow || '#000000', o.ball?.glowK ?? 1),
    uFloorY: o.floorY ?? 0, uFloorC: linear(o.floor || '#808080'), uRefl: o.mirror ?? 0, uFade: o.mirrorFade ?? 0.25, uSoft: o.soft ?? 0.09,
    uFl: pad(fl.map((f) => [f.x, f.z, f.r, f.edge ?? 0.5]), 4, [0, 0, 0, 1]), uFlC: pad(fl.map((f) => linear(f.c)), 4, [0, 0, 0]),
    uSun: sun.map((v) => v / sl), uSunC: o.sunC || [1.1, 1.04, 0.96], uSky: o.sky || [0.42, 0.45, 0.52], uFogC: linear(o.fog || o.floor || '#808080', o.fogK ?? 0.8), uFog: o.haze ?? 0.03, uSpot: o.spot ?? 0,
    uFlat: o.print ?? 0, uTopN: o.tops?.n || 1, uFT: o.decal ? [o.decal.x, o.decal.z, o.decal.w, o.decal.d] : [0, 0, 1, 1], uFTk: o.decal ? o.decal.k ?? 1 : 0,
  }, { uTop: o.tops ? { cv: o.tops.cv, mip: true, key: o.tops.key } : { cv: blank.cv, mip: true, key: 'blank' }, uFloorT: o.decal ? { cv: o.decal.cv, mip: true, key: o.decal.key } : { cv: blank.cv, mip: true, key: 'blank' } });
  c.save(); c.imageSmoothingQuality = 'high'; c.drawImage(cv, 0, 0, W, H); c.restore();
  return cam;
}

const GLASS = `uniform sampler2D uBg; uniform vec2 uOrg,uSize; uniform float uPx,uN,uK,uBev,uBend,uTint,uA,uSpin; uniform vec4 uB[6]; uniform float uR[6]; uniform vec3 uTintC;
float rr(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
float smin(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
float sd(vec2 p){float d=1e5;for(int i=0;i<6;i++){if(float(i)>=uN)break;vec4 b=uB[i];d=smin(d,rr(p-b.xy,b.zw,uR[i]),max(uK,.001));}return d;}
void main(){
  vec2 p=uOrg+vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y)/uPx; float d=sd(p),a=smoothstep(.6/uPx,-.6/uPx,d); if(a<=0.){O=vec4(0.);return;}
  vec2 e=vec2(1.2,0.),g=vec2(sd(p+e.xy)-sd(p-e.xy),sd(p+e.yx)-sd(p-e.yx)); g/=max(length(g),1e-4);
  float x=clamp(1.+d/uBev,0.,1.),bend=pow(x,2.6),rim=pow(x,9.); vec3 c=vec3(0.),ws=vec3(0.); // a domed lip: flat in the middle, steep at the edge
  for(int i=0;i<7;i++){float f=float(i)/6.;vec3 w=vec3(smoothstep(.62,0.,abs(f-.05)),smoothstep(.45,0.,abs(f-.5)),smoothstep(.62,0.,abs(f-.95)));vec2 q=(p-g*bend*uBend*(.80+.40*f))/uSize;c+=texture(uBg,clamp(q,.001,.999)).rgb*w;ws+=w;}
  c/=ws; c=mix(c,uTintC,uTint); vec2 l=vec2(cos(uSpin),sin(uSpin)); float s=max(dot(g,l),0.),s2=max(dot(-g,l),0.);
  c+=rim*(s*s*.95+s2*s2*.45+.08)-.07*bend*(1.-rim); c+=.10*pow(max(dot(g,l),0.),3.)*bend; a*=uA; O=vec4(clamp(c,0.,1.)*a,a);
}`;
/**
 * glass(c, shapes, options): real refraction with colour fringing. Shapes closer than `melt` flow together like drops.
 * shapes: [{ x, y, w, h, r }] centre and size in design px, up to six. Call it with the canvas untransformed.
 */
export function glass(c, shapes, o = {}) {
  const { bevel = 26, bend = 60, tint = 0.10, tintC = '#FFFFFF', alpha = 1, melt = 0, spin = -2.2, blur = 34, drop = 18, dark = 0.22 } = o;
  shapes = shapes.filter((q) => q.w > 2 && q.h > 2); if (!shapes.length || alpha <= 0.003) return;
  if (dark > 0) for (const q of shapes) shadowSq(c, q.x - q.w / 2, q.y - q.h / 2, q.w, q.h, q.r, blur, drop, `rgba(20,10,5,${dark * alpha})`);
  const bg = layer('glassBg'); bg.c.setTransform(1, 0, 0, 1, 0, 0); bg.c.drawImage(c.canvas, 0, 0);
  const m = 8 + melt * 0.3, x0 = Math.max(0, Math.floor(Math.min(...shapes.map((q) => q.x - q.w / 2)) - m)), y0 = Math.max(0, Math.floor(Math.min(...shapes.map((q) => q.y - q.h / 2)) - m));
  const x1 = Math.min(W, Math.ceil(Math.max(...shapes.map((q) => q.x + q.w / 2)) + m)), y1 = Math.min(H, Math.ceil(Math.max(...shapes.map((q) => q.y + q.h / 2)) + m)); if (x1 <= x0 || y1 <= y0) return;
  const pad = (a, v) => [...a, ...Array(6 - a.length).fill(v)], px = view.S;
  const cv = shade('glass', GLASS, (x1 - x0) * px, (y1 - y0) * px, {
    uOrg: [x0, y0], uSize: [W, H], uPx: px, uN: shapes.length, uK: melt, uBev: bevel, uBend: bend, uTint: tint, uTintC: arr(tintC).map((v) => v / 255), uA: alpha, uSpin: spin,
    uB: pad(shapes.map((q) => [q.x, q.y, q.w / 2, q.h / 2]), [0, 0, 0, 0]), uR: pad(shapes.map((q) => Math.min(q.r, q.w / 2, q.h / 2)), 0),
  }, { uBg: { cv: bg.cv } });
  c.drawImage(cv, x0, y0, x1 - x0, y1 - y0);
}

// ───────────── creator media ─────────────
const media = {};
/** Load a picture named in config.js. Missing or empty paths return null, so a scene can draw its own stand-in. */
export async function picture(path) {
  if (!path) return null;
  if (!media[path]) { const im = new Image(); im.src = path; try { await im.decode(); media[path] = im; } catch { throw new Error(`config.js points to "${path}", but that picture could not be opened.`); } }
  return media[path];
}
/** Fill a box with a picture, cropping the overflow. zoom and pan give stills a slow camera. */
export function cover(c, im, x, y, w, h, zoom = 1, px = 0.5, py = 0.5) {
  const k = Math.max(w / im.width, h / im.height) * zoom, sw = w / k, sh = h / k;
  c.drawImage(im, (im.width - sw) * px, (im.height - sh) * py, sw, sh, x, y, w, h);
}

// ───────────── sound ─────────────
/** cues(sections, write): collect a cue sheet with add(time, type, level, extras). */
export function cues({ duration, bpm = 120, seed = 20, sections }, write) {
  const events = [], round = (v) => Math.round(v * 1e4) / 1e4;
  write((t, type, g = 0.7, o = {}) => { if (t >= 0 && t < duration) events.push({ t: round(t), type, g: round(g), ...o }); });
  return { duration, bpm, seed, sections, events: events.sort((a, b) => a.t - b.t) };
}

// ───────────── the only entry point ─────────────
export async function boot({ duration = 15, bpm = 120, draw, events, widths = false, load }) {
  window.__errors = [];
  const film = document.getElementById('film'), c = film.getContext('2d', { alpha: false, willReadFrequently: RENDER });
  const size = () => {
    let w = innerWidth, h = innerHeight, d = devicePixelRatio || 1;
    if (!RENDER) { const k = Math.min(w / W, h / H); w = W * k; h = H * k; d = Math.min(d, 2); }
    film.style.width = w + 'px'; film.style.height = h + 'px'; film.width = Math.round(w * d); film.height = Math.round(h * d); view.S = film.width / W;
  };
  window.seek = (at) => {
    const t = mod(Number(at), duration);
    ledger.rows.length = 0; ledger.mute = 0;
    c.setTransform(film.width / W, 0, 0, film.height / H, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; c.filter = 'none'; c.shadowColor = 'transparent';
    c.save(); c.beginPath(); c.rect(0, 0, W, H); c.clip(); draw(c, t); c.restore();
    return t;
  };
  window.ZK = { duration, bpm, W, H, ledger, events, safe: SAFE };
  size(); addEventListener('resize', size);
  await loadFonts(widths); await load?.();
  window.seek(0); mountSafeZoneOverlay();
}
