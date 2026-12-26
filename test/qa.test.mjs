import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ffmpeg } from '../engine/media.mjs';
import { SAMPLE_WIDTH, SAMPLE_HEIGHT } from '../engine/qa-motion.mjs';
import {
  auditAudioFile, auditStillsDirectory, auditVideoFile, createMotionAudit,
  lintDeterminism, lintScene, runQA,
} from '../engine/qa.mjs';

function tempDir(t) {
  const dir = mkdtempSync(join(tmpdir(), 'zk-qa-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

test('lint catches visual time sources, external assets and non-determinism in local modules', (t) => {
  const dir = tempDir(t);
  const html = join(dir, 'index.html');
  writeFileSync(html, '<script type="module">import "./scene.js";</script>');
  writeFileSync(join(dir, 'scene.js'), 'import { draw } from "./draw.js"; window.seek = t => draw(t);');
  writeFileSync(join(dir, 'draw.js'), 'export const draw = t => t + Math.random();');
  assert.deepEqual(lintScene(html), ['draw.js: Math.random']);
  for (const sample of [
    'Date.now()', 'performance.now()', 'new Date()', 'setInterval(f,10)', 'requestAnimationFrame(loop)',
    'fetch("https://example.org")', '@keyframes appear{}', 'p {transition: all .3s}', 'div{will-change:transform}',
  ]) assert.ok(lintDeterminism(sample).length, sample);
  assert.deepEqual(lintDeterminism('/* Math.random() */ .a { transition: none }'), []);
  const templates = fileURLToPath(new URL('../templates/', import.meta.url));
  for (const name of readdirSync(templates).filter((f) => /^\d\d-/.test(f))) {
    assert.deepEqual(lintScene(join(templates, name, 'index.html')), [], name);
  }
});

function motion(frames, fps = 30) {
  const tracker = createMotionAudit(fps);
  frames.forEach((f) => tracker.push(f));
  return tracker.finish();
}

function image(level, contrast = 60) {
  const frame = Buffer.alloc(SAMPLE_WIDTH * SAMPLE_HEIGHT * 3, level);
  frame.fill(level + contrast, frame.length / 2);
  return frame;
}

test('motion distinguishes an isolated anomalous frame from a sustained cut and a smooth pan', () => {
  const a = image(80), b = image(94);
  const pop = motion([a, a, b, a, a]);
  assert.equal(pop.popCount, 1);
  assert.equal(pop.cutCount, 0);
  assert.deepEqual(pop.pops, [0.0667]);
  const cut = motion([a, a, b, b, b]);
  assert.equal(cut.cutCount, 1);
  assert.equal(cut.cuts[0].index, 2);
  assert.equal(cut.popCount, 0);
  assert.ok(motion(Array.from({ length: 30 }, (_, n) => image(n * 3))).ok);
  assert.equal(motion([a, image(1, 0), a]).blankCount, 1);
  assert.ok(motion(Array(31).fill(a)).errors.some((s) => /frozen/i.test(s)));
});

test('flash screen uses rolling time, spatial coverage and saturated red, including clips under one second', () => {
  const a = image(10), b = image(10);
  b.fill(Buffer.from([110, 0, 0]), 0, b.length / 2);
  // The top half barely changes luma, yet its red channel pulses rapidly.
  const burst = Array.from({ length: 9 }, (_, i) => i % 2 ? a : b);
  assert.ok(motion(burst).flashSeconds.length);
  assert.equal(motion(burst, 6).flashSeconds.length, 0);
  const small = image(10);
  small.fill(255, 0, Math.floor(small.length * 0.1));
  assert.equal(motion(burst.map((f) => f === a ? a : small)).flashSeconds.length, 0);
  assert.ok(motion(burst.map((f) => f === a ? a : image(130))).flashSeconds.length);
});

test('QA scans every frame of a tagged H.264 High encode and measures its lossless audio', async (t) => {
  const video = join(tempDir(t), 'test.mp4');
  ffmpeg([
    '-f', 'lavfi', '-i', 'testsrc2=s=160x90:r=30:d=1',
    '-f', 'lavfi', '-i', 'sine=frequency=440:sample_rate=48000:d=1',
    '-af', 'volume=7.75dB', '-ac', '2', '-c:a', 'alac',
    '-pix_fmt', 'yuv420p', '-c:v', 'libx264', '-profile:v', 'high',
    '-vf', 'setparams=range=tv:color_primaries=bt709:color_trc=bt709:colorspace=bt709', video,
  ]);
  const result = await runQA({ video, aspect: '16:9', duration: 1, fps: 30 });
  assert.ok(result.ok, result.errors.join('\n'));
  assert.equal(result.motion.frames, 30);
  assert.ok(result.embeddedAudio.seam < 0.03);
  assert.ok(result.embeddedAudio.mobileDb > -15);
  assert.ok(Math.abs(result.embeddedAudio.lufs + 14) <= 0.3);
  assert.ok(result.embeddedAudio.truePeak <= -1);
  const wrong = auditVideoFile(video, { aspect: '3:4', duration: 2, fps: 60 });
  assert.equal(wrong.errors.length, 3);
});

test('QA rejects missing colour metadata and finds a real single-frame pop', async (t) => {
  const video = join(tempDir(t), 'pop.mp4');
  ffmpeg([
    '-f', 'lavfi', '-i', 'color=black:s=160x90:r=30:d=1',
    '-vf', "drawbox=w=60:h=90:color=white:t=fill:enable='eq(n,12)'",
    '-c:v', 'libx264', '-profile:v', 'main', video,
  ]);
  const result = await runQA({ video });
  assert.ok(!result.ok);
  assert.match(result.errors.join(' '), /bt709/);
  assert.match(result.errors.join(' '), /profile=High/);
  assert.deepEqual(result.motion.pops, [0.4]);
});

test('audio checks flag sub-only mixes, clipping, loop discontinuities and wrong length', async (t) => {
  const dir = tempDir(t);
  const audio = join(dir, 'mix.wav');
  ffmpeg(['-f', 'lavfi', '-i', 'sine=frequency=40:sample_rate=48000:d=1', '-ac', '2', audio]);
  const bass = await auditAudioFile(audio, { duration: 2 });
  assert.ok(!bass.ok);
  assert.match(bass.errors.join(' '), /mobile midrange/);
  assert.match(bass.errors.join(' '), /LUFS/);
  assert.match(bass.errors.join(' '), /Expected 2s/);
  const sfx = join(dir, 'sfx-only.wav');
  ffmpeg(['-f', 'lavfi', '-i', 'sine=frequency=440:sample_rate=48000:d=1', sfx]);
  assert.ok((await auditAudioFile(sfx)).ok, 'isolated effects do not need programme loudness');
  ffmpeg(['-f', 'lavfi', '-i', 'anullsrc=r=48000:d=1', sfx]);
  assert.ok((await auditAudioFile(sfx)).ok, 'an empty effect sheet yields a silent stem');
  assert.ok(!(await auditAudioFile(sfx, { stem: false })).ok, 'a silent full mix is a failure');
  ffmpeg(['-f', 'lavfi', '-i', 'aevalsrc=sin(2*PI*440.25*t):s=48000:d=1', audio]);
  const clipped = await auditAudioFile(audio);
  assert.match(clipped.errors.join(' '), /True peak/);
  assert.match(clipped.errors.join(' '), /loop seam/);
});

test('HTML sweep finds one unsafe frame, ignores hidden text and checks CJK and Latin glyphs', async (t) => {
  const dir = tempDir(t);
  const inputHtml = join(dir, 'index.html');
  const audio = join(dir, 'sfx-only.wav');
  ffmpeg(['-f', 'lavfi', '-i', 'anullsrc=r=48000:d=1', audio]);
  writeFileSync(inputHtml, `<style>
    body { margin:0; background:linear-gradient(90deg,red,blue) }
    div { font:18px sans-serif; color:white; position:absolute; top:50%; white-space:nowrap }
  </style><p hidden>Hidden</p><div id="label">Hello 电影</div>
  <script>window.ZK = { duration: 0.25 }; window.seek = t => {label.style.left = t===0.1 ? '95%' : '30%'}</script>`);
  const { scene, audio: sound } = await runQA({ inputHtml, audio, platform: 'reels-916', width: 360, height: 640, fps: 20 });
  assert.match(sound.errors.join(' '), /Expected 0.25s/, 'audio duration must match the HTML timeline');
  assert.equal(scene.text.frames, 5);
  assert.equal(scene.text.unsafeFrames, 1);
  assert.equal(scene.text.violations[0].frame, 2);
  assert.equal(scene.text.platform, 'reels-916');
  assert.equal(scene.glyphs.tested, 6);
  assert.deepEqual(scene.seeks.coldMismatch, []);
  assert.deepEqual(scene.seeks.warmMismatch, []);
  assert.equal(scene.motion.frames, 5);
});

test('canvas seeks are audited for transforms, tofu and hidden state across browser sessions', async (t) => {
  const inputHtml = join(tempDir(t), 'index.html');
  writeFileSync(inputHtml, `<body style="margin:0"><canvas id="film" width="320" height="180"></canvas>
    <script>
      const ctx = film.getContext("2d");
      let i = 0;
      window.seek = t => {
        ctx.fillStyle = ++i % 2 ? "white" : "yellow";
        ctx.fillRect(0,0,320,180);
        ctx.save();
        ctx.translate(250,70);
        ctx.fillStyle = "black";
        ctx.font = "24px sans-serif";
        ctx.fillText("Missing �",0,0);
        ctx.restore();
      };
    </script>`);
  const { scene } = await runQA({ inputHtml, platform: 'yt-169', width: 320, height: 180, fps: 10, duration: 0.4 });
  assert.ok(!scene.ok);
  assert.equal(scene.text.unsafeFrames, 4);
  assert.ok(scene.seeks.coldMismatch.length > 0);
  assert.ok(scene.seeks.warmMismatch.length > 0);
  assert.ok(scene.glyphs.missing.includes('�'));
});

test('stills detect truncated, mismatched and repeated PNGs without rejecting a single valid frame', (t) => {
  const dir = tempDir(t);
  const png = (name, size) => ffmpeg(['-f', 'lavfi', '-i', 'testsrc2=s=' + size, '-frames:v', '1', join(dir, name)]);
  png('a.png', '160x90');
  assert.ok(auditStillsDirectory(dir).ok);
  png('b.png', '160x90');
  assert.match(auditStillsDirectory(dir).errors.join(' '), /identical/);
  png('c.png', '320x180');
  writeFileSync(join(dir, 'd.png'), 'broken');
  const result = auditStillsDirectory(dir);
  assert.match(result.errors.join(' '), /dimensions/);
  assert.match(result.errors.join(' '), /complete PNG/);
});

test('combined CLI QA verifies a short real preview and inherits its viewport, clock and platform metadata', (t) => {
  const dir = tempDir(t);
  const input = join(dir, 'index.html'), audio = join(dir, 'mix.wav');
  const video = join(dir, 'clip.mp4'), report = join(dir, 'report.json');
  const cli = fileURLToPath(new URL('../engine/cli.mjs', import.meta.url));
  const invoke = (...args) => {
    const run = spawnSync(process.execPath, [cli, ...args, '--quiet'], { encoding: 'utf8' });
    assert.equal(run.status, 0, run.stderr || run.stdout);
    return JSON.parse(run.stdout);
  };
  writeFileSync(input, `
    <body style="background:linear-gradient(to right,black,#666)">
    <div style="position:absolute;top:45%;left:45%;font:48px sans-serif;color:white">Film</div>
    <script>
      window.ZK = { W: 640, H: 360, ledger: { on:false, rows:[] } };
      window.seek = (t) => {
        const x = 280 + 10 * t;
        ZK.ledger.rows = [{s:"Film", x0:x, y0:160, x1:x+50, y1:190}];
        document.querySelector('div').style.left = x / 6.4 + '%';
      };
    </script>`);
  ffmpeg(['-f', 'lavfi', '-i', 'sine=frequency=440:sample_rate=48000:d=0.2', '-ac', '2', audio]);
  invoke('preview', '--input', input, '--fps', '15', '--duration', '0.2', '--platform', 'x-169',
    '--ss', '1.125', '--bgm', audio, '--audio-codec', 'alac', '--out', video);
  const result = invoke('qa', '--input', input, '--video', video, '--report', report);
  assert.deepEqual(result, JSON.parse(readFileSync(report, 'utf8')));
  assert.ok(result.ok);
  assert.equal(result.motion.frames, 3);
  assert.equal(result.scene.text.labels, 6);
  assert.equal(result.scene.text.width, 1920);
  assert.equal(result.scene.text.platform, 'x-169');
  assert.equal(result.video.settings.ss, 1.125);
  assert.equal(result.embeddedAudio.seconds, 0.2);
});
