import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ffmpeg, ffmpegPath, probe } from '../engine/media.mjs';
import { measureLoudness } from '../engine/loudness.mjs';

const cli = fileURLToPath(new URL('../engine/cli.mjs', import.meta.url));

function invoke(args, status = 0, env = {}) {
  const result = spawnSync(process.execPath, [cli, ...args], {
    env: { ...process.env, ...env }, encoding: 'utf8', timeout: 240_000,
  });
  assert.equal(result.status, status, [result.error, result.stderr, result.stdout].join('\n'));
  return result;
}
const run = (...args) => JSON.parse(invoke(args).stdout);
const reject = (...args) => invoke(args, 1).stderr;

function studio(t) {
  const dir = mkdtempSync(join(tmpdir(), "zk film's "));
  t.after(() => rmSync(dir, { recursive: true, force: true, maxRetries: 3 }));
  return dir;
}

// Packet hashes catch accidental re-encoding and Annex B rewriting even if decoded
// pixels look identical. Include timestamps to catch duplicated frames and drift.
function packets(file, stream) {
  return probe(file, ['-select_streams', stream, '-show_packets', '-show_data_hash', 'sha256',
    '-show_entries', 'packet=pts_time,dts_time,duration_time,flags,data_hash']).packets;
}

function film(color = 'white') {
  return `<!doctype html>
    <style>
      body { margin:0; height:100vh; background:linear-gradient(90deg,#113,#579) }
      div { position:absolute; top:45%; font: bold 48px sans-serif; color:${color} }
    </style>
    <body><div id="label">Motion</div>
    <script>
      window.seek = t => { label.style.left = 30 + 8 * t + '%' };
      window.ZK = {duration:1, bpm:110, events:()=>[
        {t:0, type:'mark', style:'pulse'}, {t:0.2, type:'click'}, {t:0.65, type:'thud'}
      ]};
    </script>`;
}

test('help, doctor and list-styles expose the available commands and working tools', () => {
  const help = invoke(['--help']).stdout;
  for (const cmd of ['doctor', 'init', 'stills', 'preview', 'master', 'patch', 'mux', 'audio', 'qa']) {
    assert.ok(help.includes(cmd));
  }
  assert.equal((invoke(['list-styles']).stdout.match(/0[1-8]-\w+/g) || []).length, 8);
  const report = run('doctor');
  assert.ok(report.renderReady);
  assert.match(report.versions.python, /NumPy/);
  const broken = invoke(['doctor'], 1, { FFMPEG_PATH: join(tmpdir(), 'definitely-missing-ffmpeg') });
  assert.match(JSON.parse(broken.stdout).errors.join(' '), /FFMPEG_PATH/);
});

test('invalid CLI input and missing files fail early with useful diagnostics', () => {
  assert.match(reject('typo'), /Unknown command/);
  assert.match(reject('preview'), /--input/);
  assert.match(reject('master', '--jobs', '1.5'), /--jobs/);
  assert.match(reject('preview', '--ss', 'NaN'), /--ss/);
  assert.match(reject('preview', '--sub', '1', '--subframes', '2'), /--sub/);
  assert.match(reject('preview', '--aspect', '4:5'), /--aspect/);
  assert.match(reject('mux', '--video', cli), /--bgm/);
  assert.match(reject('audio', '--events', cli + '.missing'), /--events/);
  assert.match(reject('init', '--style', '../unsafe'), /Unknown style/);
  const dir = invoke(['qa', '--dir', cli], 1);
  assert.equal(JSON.parse(dir.stdout).ok, false);
});

test('init outside the repo produces an editable legacy project and both stills sheets', t => {
  const dir = studio(t);
  const project = join(dir, 'film');
  const created = run('init', project, '--style', '01-apple-morph');
  assert.ok(existsSync(created.events));
  assert.ok(existsSync(created.config));
  assert.match(reject('init', project), /already exists/);
  const out = join(dir, 'stills');
  const result = run('stills', '--input', created.input, '--platform', 'xhs-34', '--out', out);
  assert.equal(result.times.length, 12);
  assert.notDeepEqual(readFileSync(result.contactSheet), readFileSync(result.safezoneSheet));
  for (const name of ['clean', 'safezone']) {
    const report = run('qa', '--dir', join(out, 'stills_' + name));
    assert.equal(report.stills.files.length, 12);
    assert.deepEqual([report.stills.width, report.stills.height], [1080, 1440]);
  }
});

test('audio exports live events, supports replay and masters a clean isolated effects stem', t => {
  const dir = studio(t);
  const input = join(dir, 'index.html');
  writeFileSync(input, film());
  const mix = run('audio', '--input', input, '--out', dir);
  assert.equal(mix.events, 2);
  assert.equal(mix.bpm, 110);
  const original = readFileSync(mix.output);
  assert.notDeepEqual(original, readFileSync(mix.sfx));
  const replay = run('audio', '--events', mix.sheet, '--out', dir);
  assert.deepEqual(original, readFileSync(replay.output));
  assert.ok(run('qa', '--audio', mix.output, '--duration', '1').audio.ok);
  assert.ok(run('qa', '--audio', mix.sfx).audio.stem);
});

test('master encodes real UHD 60 fps, oversampled PNGs, independent segments and a short tail', t => {
  const dir = studio(t);
  const input = join(dir, 'index.html');
  const video = join(dir, 'master.mp4');
  writeFileSync(input, film());
  const render = run('master', '--input', input, '--duration', '0.08333333', '--platform', 'yt-169',
    '--jobs', '2', '--ss', '1.25', '--sub', '2', '--segment', '0.03333333333333333', '--outFile', video);
  assert.deepEqual([render.width, render.height, render.fps, render.jobs, render.segments], [3840, 2160, 60, 2, 3]);
  const report = run('qa', '--video', video, '--fps', '60', '--aspect', '16:9');
  assert.equal(report.motion.frames, 5);
  assert.equal(report.video.settings.ss, 1.25);
  assert.equal(report.video.settings.sub, 2);
  assert.deepEqual(packets(video, 'v').map(p => p.flags.includes('K')), [true, false, true, false, true]);
  const bytes = readFileSync(video);
  assert.ok(bytes.indexOf('moov') < bytes.indexOf('mdat'), 'faststart');
});

test('mux copies all picture packets, patch touches only selected frames and retains exact audio', t => {
  const dir = studio(t);
  const input = join(dir, 'index.html');
  const bgm = join(dir, 'loop.wav');
  const sfx = join(dir, 'fx.wav');
  writeFileSync(input, film());
  ffmpeg(['-f', 'lavfi', '-i', 'sine=frequency=440:sample_rate=44100:d=0.5', bgm]);
  ffmpeg(['-f', 'lavfi', '-i', 'sine=frequency=800:sample_rate=48000:d=0.25', sfx]);
  const preview = run('preview', '--input', input, '--fps', '12', '--duration', '1', '--jobs', '2',
    '--segment', '0.25', '--subframes', '1', '--out', dir, '--bgm', bgm);
  assert.equal(preview.audio.audioCodec, 'aac');
  const before = packets(preview.output, 'v');
  const mux = run('mux', '--video', preview.output, '--bgm', bgm, '--sfx', sfx);
  assert.equal(mux.audioCodec, 'alac');
  assert.deepEqual(packets(mux.output, 'v'), before);
  const levels = measureLoudness(mux.output);
  assert.ok(Math.abs(levels.lufs + 14) <= 0.3 && levels.truePeak <= -1);
  const reportPath = join(dir, 'report.json');
  const qa = run('qa', '--input', input, '--video', mux.output, '--report', reportPath);
  assert.deepEqual(qa, JSON.parse(readFileSync(reportPath, 'utf8')));
  assert.equal(qa.scene.text.frames, 12);
  assert.equal(qa.motion.frames, 12);
  assert.equal(qa.embeddedAudio.seconds, 1);
  assert.deepEqual(qa.scene.seeks.coldMismatch, []);
  writeFileSync(input, film('orange'));
  const patch = ['patch', '--input', input, '--video', mux.output, '--from', '0.31', '--to', '0.50'];
  assert.match(reject(...patch, '--fps', '30'), /match the original/);
  assert.match(reject(...patch, '--out', mux.output), /separate/);
  const stripped = join(dir, 'stripped.mp4');
  ffmpeg(['-i', mux.output, '-map_metadata', '-1', '-c', 'copy', stripped]);
  assert.match(reject('patch', '--input', input, '--video', stripped, '--from', '0', '--to', '1'), /segment metadata/);
  const changed = run(...patch);
  assert.deepEqual(changed.range, { from: 0.25, to: 0.5 });
  assert.equal(changed.renderedFrames, 3);
  const after = packets(changed.output, 'v');
  assert.equal(after.length, 12);
  assert.deepEqual(after.slice(0, 3), before.slice(0, 3));
  assert.deepEqual(after.slice(6), before.slice(6));
  assert.notDeepEqual(after.slice(3, 6), before.slice(3, 6));
  assert.deepEqual(packets(changed.output, 'a'), packets(mux.output, 'a'));
  assert.deepEqual(packets(mux.output, 'v'), before);
  // Repeat at the first and last segments, this time retaining AAC priming.
  for (const [from, to] of [['0', '0.2'], ['0.76', '1']]) {
    const repaired = run('patch', '--input', input, '--video', preview.output, '--from', from, '--to', to);
    assert.equal(repaired.renderedFrames, 3);
    assert.deepEqual(packets(repaired.output, 'a'), packets(preview.output, 'a'));
    assert.deepEqual(packets(repaired.output, 'v').slice(3, 9), before.slice(3, 9));
  }
  assert.ok(!readdirSync(dir).some(name => name.startsWith('.zk-')));
});

test('failed workers leave the existing output intact and clean their work directory', t => {
  const dir = studio(t);
  const input = join(dir, 'broken.html');
  const output = join(dir, 'original.mp4');
  writeFileSync(input, '<script>window.seek = () => { throw Error("broken seek") }</script>');
  writeFileSync(output, 'keep');
  const error = reject('preview', '--input', input, '--jobs', '2', '--duration', '0.3', '--segment', '0.1', '--out', output);
  assert.match(error, /broken seek/);
  assert.equal(readFileSync(output, 'utf8'), 'keep');
  assert.ok(!readdirSync(dir).some(name => name.startsWith('.zk-')));
});

test('shutter intervals blend exactly once and low-rate muxed patches preserve every PTS', t => {
  const dir = studio(t);
  const input = join(dir, 'clock.html');
  const audio = join(dir, 'tone.wav');
  writeFileSync(input, `<body><script>
    window.ZK = {duration:2};
    window.seek = t => {
      const frame = t * 4;
      const c = Number.isInteger(frame) ? 32 : 128 + Math.floor(frame) * 16;
      document.body.style.backgroundColor = 'rgb(' + [c,c,c].join(',') + ')';
    };
  </script>`);
  ffmpeg(['-f', 'lavfi', '-i', 'sine=frequency=1000:d=2', audio]);
  const original = run('preview', '--input', input, '--fps', '4', '--sub', '2', '--segment', '0.5',
    '--jobs', '2', '--bgm', audio, '--out', dir);
  assert.equal(original.totalFrames, 8, 'use the exported duration');
  const changed = run('patch', '--input', input, '--video', original.output, '--from', '0.6', '--to', '0.7');
  const timeline = packets(changed.output, 'v');
  assert.deepEqual(timeline, packets(original.output, 'v'));
  assert.deepEqual(timeline.map(p => +p.pts_time), [0, 0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75]);
  const { stdout, status } = spawnSync(ffmpegPath(),
    ['-v', 'error', '-i', changed.output, '-vf', 'crop=2:2,format=gray', '-f', 'rawvideo', '-an', '-']);
  assert.equal(status, 0);
  assert.equal(stdout.length, 32);
  for (let frame = 0; frame < 8; frame++) {
    const expected = 80 + 8 * frame;
    assert.ok(Math.abs(stdout[frame * 4] - expected) <= 2, `frame ${frame} expected ${expected}, got ${stdout[frame * 4]}`);
  }
});
