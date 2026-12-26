import { createHash } from 'node:crypto';
import { existsSync, readFileSync, realpathSync, statSync } from 'node:fs';
import { dirname, relative, resolve, sep } from 'node:path';
import { ASPECT_PRESETS, SAFE_ZONES } from './core/safezone.js';
import { openStage } from './stage.mjs';
import { auditMotion } from './qa-media.mjs';

export function lintDeterminism(source) {
  // Legacy templates stop autoplay on the first external seek. Their preview
  // player can use a wall clock. Keep checking all code outside that player.
  const hidden = new Set(Array.from(
    source.matchAll(/(?:body|html)?\.render\s+([#.][\w-]+)\s*\{[^{}]*display\s*:\s*none\b/g),
    ([, selector]) => selector,
  ));
  const clean = source
    .replace(/<!--[\s\S]*?-->|\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, '')
    .replace(/([#.][\w-]+)\s*\{[^{}]*\}/g, (rule, selector) => hidden.has(selector) ? '' : rule)
    .replace(/manualControl\s*=\s*false;\s*const start = performance\.now\(\);\s*function loop\(now\)\s*\{\s*if \(manualControl\) return;[^{}]*\}\s*requestAnimationFrame\(loop\);/g, '')
    .replace(/if\s*\(RENDER\)\s*return true;[\s\S]*?(?=<\/script>)/gi, '');
  const violations = new Set();
  const js = /\b(?:Math\s*\.\s*random|Date\s*\.\s*now|performance\s*\.\s*now|crypto\s*\.\s*(?:getRandomValues|randomUUID)|setTimeout|setInterval|requestAnimationFrame)\s*\(|\bnew\s+Date\s*\(\s*\)/g;
  const css = /@(?:-webkit-)?keyframes\b|\b(?:animation(?:-name)?|transition|will-change|backdrop-filter)\s*:(?!\s*none\b)/g;
  for (const match of [...clean.matchAll(js), ...clean.matchAll(css)]) {
    violations.add(match[0].trim().replace(/\s*[(:]$/, ''));
  }
  if (/(?:\b(?:src|href)\s*=|\b(?:fetch|url)\s*\(|\b(?:import|from)\s+)\s*['"]?(?:https?:)?\/\//i.test(clean)) {
    violations.add('network dependency');
  }
  return [...violations];
}

// Follow local scene modules, including indirect dependencies. The built-in
// engine runtime and the OS outside the scene directory aren't scene code.
export function lintScene(inputHtml) {
  const first = realpathSync(inputHtml);
  const root = dirname(first);
  const seen = new Set();
  const errors = [];
  function scan(path) {
    if (seen.has(path)) return;
    seen.add(path);
    const source = readFileSync(path, 'utf8');
    const violations = lintDeterminism(source);
    if (violations.length) errors.push(`${relative(root, path)}: ${violations.join(', ')}`);
    for (const [, ref] of source.matchAll(/(?:\b(?:src|href)\s*=\s*|\b(?:import|from)\s*\(?\s*)["']([^"']+?\.(?:m?js|css))(?:[?#][^"']*)?["']/gi)) {
      if (/^(?:[a-z]+:|\/\/|\/engine\/core\/)/i.test(ref)) continue;
      const next = ref.startsWith('/') ? resolve(root, '.' + ref) : resolve(dirname(path), ref);
      if (!existsSync(next)) continue; // Loading failures are reported by the browser.
      const file = realpathSync(next);
      if (file.startsWith(root + sep) && statSync(file).isFile()) scan(file);
    }
  }
  scan(first);
  return errors;
}

// Runs in the film's browser. Prefer the film's explicit essential-text ledger
// (it understands custom cameras and effects). Otherwise intercept visible
// canvas text during seek. DOM and SVG text ranges are checked in both modes.
function installTextAudit(zone) {
  const ledger = window.ZK?.ledger;
  if (ledger) ledger.on = true;
  const canvasRows = [];
  const checked = new Set();
  const missing = new Set();
  const probe = document.createElement('canvas');
  probe.width = probe.height = 96;
  const ctx = probe.getContext('2d', { willReadFrequently: true });
  const fill = CanvasRenderingContext2D.prototype.fillText;
  function ink(ch) {
    ctx.clearRect(0, 0, 96, 96);
    fill.call(ctx, ch, 15, 68);
    const data = ctx.getImageData(0, 0, 96, 96).data;
    let value = 0;
    for (let i = 3; i < data.length; i += 4) value = (Math.imul(value, 31) + data[i]) | 0;
    return value;
  }
  const tofu = new Map();
  function glyphs(text, font) {
    font = font.replace(/[\d.]+px(?:\s*\/\s*[^ ]+)?/, '48px');
    for (const ch of text) {
      if (!/[\p{Script=Han}\p{Script=Latin}\p{Script=Hangul}\p{Script=Hiragana}\p{Script=Katakana}\p{Co}\ufffd]/u.test(ch)) continue;
      const key = font + '\0' + ch;
      if (checked.has(key)) continue;
      checked.add(key);
      ctx.font = font;
      if (!tofu.has(font)) tofu.set(font, [0, ink('\u{10fffe}'), ink('\u0378')]);
      if (ch === '\ufffd' || tofu.get(font).includes(ink(ch))) missing.add(ch);
    }
  }

  function visible(el) {
    if (el.closest('[data-zk-decorative],#zk-safezone-overlay,script,style,noscript,template')) return false;
    return el.checkVisibility({ opacityProperty: true, visibilityProperty: true });
  }

  if (!ledger) {
    for (const method of ['fillText', 'strokeText']) {
      const draw = CanvasRenderingContext2D.prototype[method];
      CanvasRenderingContext2D.prototype[method] = function(s, x, y, max) {
        draw.apply(this, arguments);
        if (!this.canvas.isConnected || this.globalAlpha < 0.5 || !visible(this.canvas)) return;
        const m = this.measureText(s);
        const scale = max != null && m.width > max ? max / m.width : 1;
        const rect = this.canvas.getBoundingClientRect();
        const matrix = this.getTransform();
        const xs = [], ys = [];
        for (const a of [x - scale * m.actualBoundingBoxLeft, x + scale * m.actualBoundingBoxRight]) {
          for (const b of [y - m.actualBoundingBoxAscent, y + m.actualBoundingBoxDescent]) {
            const point = matrix.transformPoint({ x: a, y: b });
            xs.push(rect.x + point.x * rect.width / this.canvas.width);
            ys.push(rect.y + point.y * rect.height / this.canvas.height);
          }
        }
        canvasRows.push({ s: String(s), x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys), font: this.font });
      };
    }
  }

  window.__zkTextAudit = () => {
    const issues = [];
    let labels = 0;
    function check(text, l, t, r, b, font) {
      if (!text.trim() || r <= l || b <= t) return;
      labels++;
      glyphs(text, font);
      if (l < innerWidth * zone.left - 1 || r > innerWidth * (1 - zone.right) + 1 ||
          t < innerHeight * zone.top - 1 || b > innerHeight * (1 - zone.bottom) + 1) {
        issues.push({ text: text.slice(0, 100), bounds: [l, t, r, b].map(Math.round) });
      }
    }
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const range = new Range();
    while (walk.nextNode()) {
      const node = walk.currentNode;
      const el = node.parentElement;
      if (!node.data.trim() || !visible(el)) continue;
      range.selectNodeContents(node);
      const style = getComputedStyle(el);
      for (const r of range.getClientRects()) {
        check(node.data, r.left, r.top, r.right, r.bottom, style.fontWeight + ' 48px ' + style.fontFamily);
      }
    }
    const sx = ledger ? innerWidth / (window.ZK.W || innerWidth) : 1;
    const sy = ledger ? innerHeight / (window.ZK.H || innerHeight) : 1;
    for (const row of ledger?.rows || canvasRows) {
      check(String(row.s), row.x0 * sx, row.y0 * sy, row.x1 * sx, row.y1 * sy, row.font || '48px sans-serif');
    }
    canvasRows.length = 0;
    return { labels, issues };
  };
  window.__zkGlyphReport = () => ({
    tested: checked.size, missing: [...missing],
    failedFonts: [...document.fonts].filter((f) => f.status === 'error').map((f) => f.family),
  });
}

async function compareSeeks(stage, options, count, fps) {
  const length = Math.min(12, count);
  const frames = Array.from({ length }, (_, i) => Math.floor(i * (count - 1) / Math.max(1, length - 1)));
  async function hash(browser, frame) {
    options.signal?.throwIfAborted();
    return createHash('sha256').update(await browser.seekAndCapture(frame / fps)).digest('hex');
  }
  const expected = new Map();
  const warmMismatch = [], coldMismatch = [];
  for (const frame of frames) expected.set(frame, await hash(stage, frame));
  const cold = await openStage(options);
  try {
    for (const frame of frames.toReversed()) {
      if (await hash(cold, frame) !== expected.get(frame)) coldMismatch.push(frame);
      if (await hash(stage, frame) !== expected.get(frame)) warmMismatch.push(frame);
    }
  } finally {
    await cold.close();
  }
  return { frames, warmMismatch, coldMismatch };
}

export async function auditScene({ inputHtml, aspect = '3:4', platform, duration, fps = 60, ss = 1, width, height, video, onProgress, signal }) {
  const errors = [], warnings = [];
  const lint = lintScene(inputHtml);
  if (lint.length) errors.push('Determinism lint failed. ' + lint.join(' / '));
  if (!Object.hasOwn(ASPECT_PRESETS, aspect)) throw new Error(`Unsupported aspect: ${aspect}`);
  const preset = ASPECT_PRESETS[aspect];
  platform ??= preset.defaultPlatform;
  if (!Object.hasOwn(SAFE_ZONES, platform)) throw new Error(`Unsupported safe zone: ${platform}`);
  width ??= preset.preview[0];
  height ??= preset.preview[1];
  const options = { inputHtml, width, height, aspect, platform, ss, signal };
  const stage = await openStage(options);
  try {
    duration ??= await stage.evaluate('window.ZK?.duration ?? 15');
    const count = Math.round(duration * fps);
    if (!Number.isSafeInteger(count) || count < 1) throw new Error('Expected a duration of at least one frame.');
    onProgress?.('QA · comparing seeks in two independent browsers');
    const seeks = await compareSeeks(stage, options, count, fps);
    if (seeks.coldMismatch.length) errors.push(`Dual-browser mismatch on frames ${seeks.coldMismatch}.`);
    if (seeks.warmMismatch.length) errors.push(`Repeated seek mismatch on frames ${seeks.warmMismatch}.`);
    await stage.evaluate(`(${installTextAudit})(${JSON.stringify(SAFE_ZONES[platform])})`);
    const violations = [];
    let unsafeFrames = 0, labels = 0;
    async function* scanFrames() {
      for (let frame = 0; frame < count; frame++) {
        signal?.throwIfAborted();
        await stage.seek(frame / fps);
        const result = await stage.evaluate('window.__zkTextAudit()');
        labels += result.labels;
        if (result.issues.length) {
          unsafeFrames++;
          for (const issue of result.issues) {
            if (violations.length < 20 && !violations.some((v) => v.text === issue.text)) {
              violations.push({ frame, seconds: frame / fps, ...issue });
            }
          }
        }
        if (frame % 120 === 0 || frame === count - 1) onProgress?.(`QA · ${platform} text ${frame + 1}/${count}`);
        if (!video) yield await stage.capture({ scale: Math.min(1, 192 / (ss * Math.min(width, height))) });
      }
    }
    let motion;
    if (video) {
      await scanFrames().next(); // No images yielded when checking a supplied encoded film.
    } else {
      motion = await auditMotion({ producer: scanFrames(), fps, expectedFrames: count, signal });
      errors.push(...motion.errors);
    }
    const glyphs = await stage.evaluate('window.__zkGlyphReport()');
    if (glyphs.missing.length) errors.push(`Missing or tofu glyphs: ${glyphs.missing.join(' ')}`);
    if (glyphs.failedFonts.length) warnings.push(`Font fallback used: ${glyphs.failedFonts.join(', ')}`);
    if (unsafeFrames) errors.push(`${unsafeFrames} frame${unsafeFrames === 1 ? '' : 's'} with text outside the ${platform} safe zone.`);
    if (!labels) warnings.push('No text detected. Supply window.ZK.ledger.rows for rasterized or WebGL text.');
    return {
      ok: !errors.length, errors, warnings, duration: count / fps, fps, lint, seeks, glyphs, motion,
      text: { platform, width, height, frames: count, labels, unsafeFrames, violations },
    };
  } finally {
    await stage.close();
  }
}
