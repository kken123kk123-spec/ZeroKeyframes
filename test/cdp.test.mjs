import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { findChromiumBinary, findFfmpegBinary, findFfprobeBinary, findPythonBinary } from '../engine/cdp.mjs';
import { openStage } from '../engine/stage.mjs';

function temporary(t) {
  const root = mkdtempSync(join(tmpdir(), 'zk stage '));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  return root;
}

function mockBinary(root, name) {
  const path = join(root, name + (process.platform === 'win32' ? '.exe' : ''));
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, '', { mode: 0o755 });
  return path;
}

test('discovery honors explicit tools, matching ffprobe, PATH and numeric Playwright revisions', t => {
  const root = temporary(t);
  for (const key of ['ZEROKEYFRAMES_CHROME', 'CHROMIUM_PATH', 'CHROME_PATH', 'CHROME_BIN',
    'FFMPEG_PATH', 'FFMPEG', 'FFPROBE_PATH', 'FFPROBE', 'PYTHON_PATH', 'PLAYWRIGHT_BROWSERS_PATH', 'PATH']) {
    const value = process.env[key];
    t.after(() => {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    });
    delete process.env[key];
  }

  const ffmpeg = mockBinary(root, 'ffmpeg');
  const probe = mockBinary(root, 'ffprobe');
  process.env.PATH = root;
  assert.equal(findFfmpegBinary(), ffmpeg);
  process.env.FFMPEG_PATH = mockBinary(root, 'custom/ffmpeg');
  assert.equal(findFfmpegBinary(), process.env.FFMPEG_PATH);
  assert.equal(findFfprobeBinary(), probe);
  const sibling = mockBinary(root, 'custom/ffprobe');
  assert.equal(findFfprobeBinary(), sibling);
  process.env.FFPROBE_PATH = probe;
  assert.equal(findFfprobeBinary(), probe);
  process.env.PYTHON_PATH = process.execPath;
  assert.equal(findPythonBinary(), process.execPath);

  process.env.PLAYWRIGHT_BROWSERS_PATH = root;
  mockBinary(root, 'chromium_headless_shell-999/test/headless_shell');
  const latest = mockBinary(root, 'chromium_headless_shell-1100/test/chrome-headless-shell');
  assert.equal(findChromiumBinary(), latest);
  process.env.ZEROKEYFRAMES_CHROME = process.execPath;
  assert.equal(findChromiumBinary(), process.execPath);
  process.env.ZEROKEYFRAMES_CHROME = join(root, 'missing');
  assert.equal(findChromiumBinary(), null);
});

function pngSize(bytes) {
  assert.equal(bytes.toString('ascii', 1, 4), 'PNG');
  return [bytes.readUInt32BE(16), bytes.readUInt32BE(20)];
}

test('external stages await scene readiness, preserve CSS layout and capture supersampled pixels', async t => {
  const root = temporary(t);
  const inputHtml = join(root, 'scene #1.html');
  writeFileSync(inputHtml, `<!doctype html><body><script type="module">
    import { clamp } from '/engine/core/index.js';
    window.ready = new Promise(resolve => setTimeout(() => {
      window.initialized = true;
      resolve(true);
    }, 40));
    window.seek = async t => {
      await Promise.resolve();
      if (t < 0) throw Error('fixture seek error');
      document.body.style.backgroundColor = clamp(t) ? 'blue' : 'red';
    };
  </script>`);
  const stage = await openStage({ inputHtml, width: 320, height: 200, ss: 1.5, safezone: true });
  t.after(() => stage.close());
  assert.deepEqual(await stage.evaluate('[window.initialized, innerWidth, innerHeight, devicePixelRatio]'),
    [true, 320, 200, 1.5]);
  assert.deepEqual(await stage.evaluate('Object.fromEntries(new URLSearchParams(location.search))'),
    { render: '1', aspect: '3:4', platform: 'xhs-34', ss: '1.5', safezone: '1' });

  const red = await stage.seekAndCapture(0);
  assert.deepEqual(pngSize(red), [480, 300]);
  assert.notDeepEqual(await stage.seekAndCapture(1), red);
  assert.deepEqual(await stage.seekAndCapture(0), red);
  assert.deepEqual(pngSize(await stage.capture({ scale: 0.1 })), [48, 30]);
  await assert.rejects(stage.seek(-1), /fixture seek error/);
  await assert.rejects(stage.seek(Infinity), /finite/);
  const url = await stage.evaluate('location.href');
  const partial = await fetch(url, { headers: { Range: 'bytes=0-8' } });
  assert.equal(partial.status, 206);
  assert.equal(await partial.text(), '<!doctype');
  await stage.close();
  await assert.rejects(fetch(url));
});

test('reports page initialization errors and cleans up the stage', async t => {
  const inputHtml = join(temporary(t), 'broken.html');
  await assert.rejects(openStage({ inputHtml }), /not found/);
  writeFileSync(inputHtml, '<script>window.ready = Promise.reject(new Error("fixture failed to initialize"))</script>');
  await assert.rejects(openStage({ inputHtml }), /fixture failed to initialize/);
});

const templates = fileURLToPath(new URL('../templates/', import.meta.url));
for (const name of readdirSync(templates).filter(name => /^\d\d-/.test(name)).sort()) {
  test(`template ${name} renders in portrait, vertical and landscape`, async () => {
    const inputHtml = join(templates, name, 'index.html');
    for (const [aspect, width, height] of [['3:4', 540, 720], ['9:16', 360, 640], ['16:9', 640, 360]]) {
      const stage = await openStage({ inputHtml, aspect, width, height, safezone: aspect === '9:16' });
      try {
        const first = await stage.seekAndCapture(1.25);
        assert.deepEqual(pngSize(first), [width, height]);
        assert.equal(await stage.evaluate('!!document.getElementById("zk-safezone-overlay")'), aspect === '9:16');
        if (aspect === '3:4') {
          const later = await stage.seekAndCapture(11.5);
          assert.ok(!later.equals(first), 'the stage should animate');
          assert.ok((await stage.seekAndCapture(1.25)).equals(first), 'seeking backwards must reproduce the first pixels');
        }
      } finally {
        await stage.close();
      }
    }
  });
}
