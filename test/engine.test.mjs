import test from 'node:test';
import assert from 'node:assert/strict';

import {
  beatToSec,
  clamp,
  createClock,
  mulberry32,
  remap,
  seededShuffle,
} from '../engine/core/clock.js';
import { liquidSpan, multiSpring, spring } from '../engine/core/springs.js';
import { cameraTransformCSS, evaluateCamera } from '../engine/core/camera.js';
import { ASPECT_PRESETS, getSafeZone } from '../engine/core/safezone.js';
import {
  createLiquidGlassFilterMarkup,
  evaluateCursor,
  maskedRiseStyle,
  morphRect,
  printOffsetShadow,
  typeText,
} from '../engine/core/primitives.js';
import { detectFrameSpikes } from '../engine/qa.mjs';
import { findChromiumBinary, findFfmpegBinary } from '../engine/cdp.mjs';

test('clock helpers and seeded PRNG are strictly deterministic', () => {
  assert.equal(beatToSec(8, 120), 4);
  assert.equal(clamp(1.5, 0, 1), 1);
  assert.equal(remap(5, 0, 10, 100, 200), 150);

  const clk = createClock({ duration: 30, fps: 60, bpm: 120 });
  assert.equal(clk.totalFrames, 1800);
  assert.equal(clk.bar(1), 2);

  const r1 = mulberry32(42);
  const r2 = mulberry32(42);
  assert.deepEqual([r1(), r1(), r1()], [r2(), r2(), r2()]);
  assert.deepEqual(seededShuffle([1, 2, 3, 4, 5], 99), seededShuffle([1, 2, 3, 4, 5], 99));
});

test('analytical springs settle cleanly and multiSpring is pure in t', () => {
  assert.equal(spring(-0.5), 0);
  assert.equal(spring(0), 0);
  assert.ok(Math.abs(spring(2.0, 'apple') - 1) < 1e-3);
  assert.ok(Math.abs(spring(2.0, { stiffness: 100, damping: 20, mass: 1 }) - 1) < 1e-3); // critical
  assert.ok(Math.abs(spring(3.0, { stiffness: 100, damping: 40, mass: 1 }) - 1) < 1e-2); // overdamped

  const kfs = [
    { t: 0, v: 0 },
    { t: 1, v: 100 },
    { t: 2, v: 40 },
  ];
  assert.equal(multiSpring(0.5, kfs), 0);
  assert.ok(multiSpring(1.8, kfs) > 95);
  assert.ok(Math.abs(multiSpring(5.0, kfs) - 40) < 0.1);

  const span = liquidSpan(1.12, 0, 100, 200, 300, 1.0);
  assert.ok(span.end - span.start > 100, 'leading edge should stretch ahead of trailing edge');
});

test('camera, safe zones, and visual primitives compute cleanly', () => {
  const cam = evaluateCamera(3.0, [{ t: 0, scale: 1, x: 0, y: 0 }, { t: 1, scale: 1.2, x: 50, y: -30 }]);
  assert.ok(Math.abs(cam.scale - 1.2) < 0.01);
  assert.match(cameraTransformCSS(cam), /translate3d\(-50\.0/);

  assert.deepEqual(ASPECT_PRESETS['3:4'].master, [2160, 2880]);
  assert.equal(getSafeZone('xhs-34').bottom, 0.18);

  assert.equal(maskedRiseStyle(0).opacity, 0);
  assert.equal(maskedRiseStyle(1).clipPath, 'inset(0% 0% 0.00% 0%)');
  assert.equal(printOffsetShadow(0), 'none');
  assert.match(printOffsetShadow(1), /#FF2BD6/);
  assert.equal(typeText('ZeroKeyframes', 1.5, 1.0, 2.0), 'ZeroKe');

  const box = morphRect(4.0, [
    { t: 0, x: 0, y: 0, w: 100, h: 40, r: 20 },
    { t: 1, x: 50, y: 60, w: 400, h: 300, r: 32 },
  ]);
  assert.ok(Math.abs(box.w - 400) < 0.5);

  const cur = evaluateCursor(1.06, [{ t: 0, x: 0, y: 0 }, { t: 0.5, x: 300, y: 400 }], [1.0]);
  assert.ok(cur.scale < 0.98);

  const glass = createLiquidGlassFilterMarkup('glass-test');
  assert.match(glass, /feDisplacementMap/);
});

test('QA spike detector catches single-frame luminance pops', () => {
  const diffs = [0.02, 0.02, 0.025, 0.45, 0.02, 0.02];
  const spikes = detectFrameSpikes(diffs);
  assert.equal(spikes.length, 1);
  assert.equal(spikes[0].index, 3);
});

test('host binary discovery finds local Chromium and FFmpeg', () => {
  assert.ok(findChromiumBinary(), 'Expected Chromium or Chrome on host');
  assert.ok(findFfmpegBinary(), 'Expected ffmpeg path');
});
