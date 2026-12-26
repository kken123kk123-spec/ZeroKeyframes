import test from 'node:test';
import assert from 'node:assert/strict';
import { concatList, layout, planSegments, renderSettings } from '../engine/segments.mjs';
import { getSafeZone } from '../engine/core/safezone.js';

test('fixed segment boundaries cover odd frame counts exactly once', () => {
  for (const fps of [1, 24, 25, 30, 60, 120]) {
    for (const totalFrames of [1, 2, 5, 123, 10001]) {
      for (const segmentFrames of [1, 7, fps, 120]) {
        const parts = planSegments({ totalFrames, fps, segmentFrames });
        assert.equal(parts.length, Math.ceil(totalFrames / segmentFrames));
        let expected = 0;
        for (const { start, end } of parts) {
          assert.equal(start, expected);
          assert.ok(end > start && end - start <= segmentFrames);
          expected = end;
        }
        assert.equal(expected, totalFrames);
      }
    }
  }
});

test('a 50-minute 4K job needs only the segments intersecting [from,to)', () => {
  const settings = renderSettings({ mode: 'master', aspect: '16:9', duration: 3000 });
  assert.deepEqual([settings.width, settings.height, settings.fps, settings.sub], [3840, 2160, 60, 2]);
  assert.equal(settings.totalFrames, 180000);
  assert.deepEqual(planSegments(settings, 2400.025, 2402), [{ start: 144000, end: 144120 }]);
  assert.equal(planSegments(settings, 2401.9, 2402.01).length, 2);
  assert.deepEqual(planSegments(settings, 2999, 3000), [{ start: 179880, end: 180000 }]);
  const fractional = renderSettings({ mode: 'preview', fps: 30, duration: 1, segment: 0.1 });
  assert.deepEqual(planSegments(fractional, 0.3, 0.1 + 0.3), [{ start: 9, end: 12 }]);
  for (const [from, to] of [[-1, 0], [5, 4], [5, 5], [NaN, 3], [0, 3000.1]]) {
    assert.throws(() => planSegments(settings, from, to), /--from.*--to/);
  }
});

test('concat clock carries microsecond rounding across joins and quotes filenames', () => {
  const settings = { totalFrames: 180000, fps: 60, segmentFrames: 73 };
  const parts = planSegments(settings, 0.2, 2999).map(p => ({ ...p, file: "film's " + p.start }));
  const list = concatList(parts, settings, 'saved.mp4');
  const sum = [...list.matchAll(/^duration (\d+)us$/gm)].reduce((s, m) => s + Number(m[1]), 0);
  assert.equal(sum, 3_000_000_000);
  assert.ok(list.includes("file 'film'\\''s 0'"));
  assert.throws(() => concatList([{ start: 0, end: 1, file: 'malformed\nname' }], settings), /newline/);
});

test('platform aliases preserve the original presets and infer an appropriate layout', () => {
  for (const [id, aspect] of [['xhs-34', '3:4'], ['reels-916', '9:16'], ['yt-169', '16:9'], ['x-169', '16:9']]) {
    assert.equal(layout({ platform: id }).aspect, aspect);
  }
  assert.deepEqual(getSafeZone('reels'), getSafeZone('reels-916'));
  assert.deepEqual(getSafeZone('youtube'), getSafeZone('yt-169'));
  assert.throws(() => layout({ aspect: '__proto__' }), /aspect/);
  assert.throws(() => layout({ platform: 'bogus' }), /platform/);
  assert.equal(renderSettings({ mode: 'preview', subframes: 4 }).sub, 4);
  for (const bad of [{ fps: 0 }, { duration: -2 }, { ss: 0.1 }, { sub: 1.5 }, { segment: 0 }]) {
    assert.throws(() => renderSettings({ mode: 'master', ...bad }));
  }
});
