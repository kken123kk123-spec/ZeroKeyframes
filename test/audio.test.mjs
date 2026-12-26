import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { findFfmpegBinary, findPythonBinary } from '../engine/cdp.mjs';
import { auditAudioFile } from '../engine/qa-media.mjs';

const engine = fileURLToPath(new URL('../engine/audio.py', import.meta.url));

function studio(t) {
  const dir = mkdtempSync(join(tmpdir(), 'zk sound '));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const events = join(dir, 'events.json');
  const python = findPythonBinary();
  const ffmpeg = findFfmpegBinary();
  assert.ok(python && ffmpeg, 'Install Python 3 with NumPy and FFmpeg before testing audio.');
  function run(sheet, ...args) {
    writeFileSync(events, JSON.stringify(sheet));
    return spawnSync(python, [engine, '--events', events, '--out', dir, ...args], {
      encoding: 'utf8', env: { ...process.env, FFMPEG_PATH: ffmpeg },
    });
  }
  function synth(sheet, ...args) {
    const result = run(sheet, ...args);
    assert.equal(result.status, 0, result.error?.message || result.stderr);
    const report = JSON.parse(result.stdout);
    return { report, mix: pcm(report.output), stem: pcm(report.sfx) };
  }
  return { run, synth };
}

function pcm(file) {
  const wav = readFileSync(file);
  assert.equal(wav.toString('ascii', 0, 4), 'RIFF');
  assert.equal(wav.readUInt16LE(22), 2);
  assert.equal(wav.readUInt32LE(24), 48000);
  assert.equal(wav.readUInt16LE(34), 16);
  return wav.subarray(wav.indexOf('data') + 8);
}

function rms(sound, from, to, channel = 0) {
  let power = 0, count = 0;
  for (let i = Math.round(48000 * from); i < Math.round(48000 * to); i++) {
    power += sound.readInt16LE(i * 4 + channel * 2) ** 2;
    count++;
  }
  return Math.sqrt(power / count) / 32768;
}

test('flagship cue vocabulary renders to two loopable, metered stereo WAVs', async (t) => {
  const names = ('key type space enter cap click tick tap latch flap sub thud kick slam stamp land hit ' +
    'whoosh riser liquid fill trace slide flood pen marker rip paper pop glass coil ripple').split(' ');
  const sheet = names.map((type, i) => ({
    t: i / 8, type, g: 0.62, p: 0.88, pan: -0.7, to: 0.3, soft: type === 'pen',
  }));
  sheet.push({ t: 0, type: 'mark', n: 'intro', g: 0 }, { t: 2, type: 'mark', n: 'drop', g: 0 });
  const duration = 4.12525; // Last partial millisecond spans a limiter block boundary.
  const { report, mix, stem } = studio(t).synth(sheet, '--duration', String(duration));
  assert.equal(report.events, names.length);
  assert.equal(report.sections, 2);
  assert.ok(Math.abs(report.mix_lufs + 14) <= 0.2);
  assert.ok(report.mix_tp <= -1 && report.sfx_tp <= -1);
  assert.equal(mix.length, Math.round(48000 * duration) * 4);
  assert.equal(stem.length, mix.length);
  for (const path of [report.output, report.sfx]) {
    const audit = await auditAudioFile(path, { duration });
    assert.equal(audit.ok, true, JSON.stringify(audit));
    assert.ok(audit.seam < 0.001);
  }
});

test('seeded effects obey the sample clock, stereo pan and circular placement', (t) => {
  const { synth } = studio(t);
  const sheet = {
    duration: 1, seed: 5, bpm: 110,
    events: [
      { time: 0.2, type: 'key', pitch: 1.1, gain: 0.8, pan: -1 },
      { time: 0.93, type: 'whoosh', duration: 0.14, pan: 1 },
    ],
  };
  const { mix, stem } = synth(sheet);
  assert.equal(rms(stem, 0.1, 0.2), 0);
  assert.ok(rms(stem, 0.2, 0.23) > 0.02);
  assert.equal(rms(stem, 0.2, 0.23, 1), 0);
  assert.ok(rms(stem, 0, 0.04, 1) > 0.01, 'the end of the effect wraps to sample zero');
  assert.equal(rms(stem, 0.45, 0.9), 0);
  assert.ok(rms(mix, 0.45, 0.9) > 0.01);
  const again = synth(sheet);
  assert.ok(mix.equals(again.mix) && stem.equals(again.stem));
  const alternate = synth(sheet, '--seed', '8', '--bpm', '125');
  assert.equal(alternate.report.seed, 8);
  assert.equal(alternate.report.bpm, 125);
  assert.ok(!stem.equals(alternate.stem));
});

test('arbitrary section names control musical beds and drum drops without bleeding into SFX', (t) => {
  const { synth } = studio(t);
  const { mix, stem, report } = synth({
    duration: 2,
    sections: [
      { name: 'reveal', t: 1, style: 'drop', root: 98 },
      { name: 'intro', t: 0, style: 'ambient', drums: false, gain: 0.18 },
    ],
  });
  assert.equal(report.sections, 2);
  assert.equal(report.sfx_tp, null);
  assert.ok(stem.every((byte) => byte === 0));
  assert.ok(rms(mix, 1, 1.075) > 3 * rms(mix, 0.5, 0.575));
});

test('invalid cue sheets fail before replacing a previously mastered file', (t) => {
  const { run, synth } = studio(t);
  const { report, mix } = synth({ duration: 0.7, events: [{ t: 0.3, type: 'pop' }] });
  for (const [sheet, pattern] of [
    [[{ t: -1, type: 'click' }], /events\[0\]\.t/],
    [[{ t: 0, type: 'other' }], /Unsupported cue type/],
    [[{ t: 0, type: 'pop', pan: 3 }], /pan/],
    [{ sections: [{ t: 0 }, { t: 0 }] }, /unique start/],
    [{ score: false, duration: 1, events: [] }, /silent/],
  ]) {
    const result = run(sheet);
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, pattern);
    assert.ok(mix.equals(pcm(report.output)));
  }
});

test('score disabled masters effects alone, with no score or stem drift', (t) => {
  const { mix, stem, report } = studio(t).synth({
    duration: 1,
    score: false,
    events: [{ t: 0.1, type: 'glass' }],
  });
  assert.equal(report.sections, 0);
  assert.ok(mix.equals(stem));
  assert.ok(Math.abs(report.mix_lufs + 14) <= 0.2);
});
