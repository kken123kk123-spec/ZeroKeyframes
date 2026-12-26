import { execFile } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { findPythonBinary } from './cdp.mjs';
import { ASPECT_PRESETS } from './core/safezone.js';
import { ffmpegPath, requireFile } from './media.mjs';
import { layout, numberInRange } from './segments.mjs';
import { openStage } from './stage.mjs';

const execute = promisify(execFile);
const script = fileURLToPath(new URL('./audio.py', import.meta.url));

async function exportSheet(inputHtml, options) {
  const { aspect, platform } = layout(options);
  const [width, height] = ASPECT_PRESETS[aspect].preview;
  const stage = await openStage({ inputHtml, aspect, platform, width, height });
  try {
    await stage.seek(0);
    const result = await stage.evaluate(`(async () => {
      const film = window.ZK;
      if (!film || typeof film.events !== 'function') return null;
      const sheet = await film.events();
      return { duration: film.duration, bpm: film.bpm, ...(Array.isArray(sheet) ? { events: sheet } : sheet) };
    })()`);
    if (!result) throw new Error('The scene must export window.ZK.events(). Alternatively use --events events.json.');
    return result;
  } finally {
    await stage.close();
  }
}

export async function audioProject(options = {}) {
  const { inputHtml, onProgress, signal } = options;
  const outDir = resolve(options.outDir || 'out');
  const python = findPythonBinary();
  if (!python) throw new Error('Audio synthesis needs Python 3.9+ with NumPy. Set PYTHON_PATH to your interpreter.');
  if (inputHtml && options.events) throw new Error('Choose either --input film.html or --events events.json.');
  let events = options.events;
  if (inputHtml) {
    onProgress?.('Exporting window.ZK.events()');
    const sheet = await exportSheet(requireFile(inputHtml, '--input'), options);
    mkdirSync(outDir, { recursive: true });
    events = join(outDir, 'events.json');
    writeFileSync(events, JSON.stringify(sheet, null, 2) + '\n');
  }
  events = requireFile(events || 'events.json', '--events');
  const args = [script, '--events', events, '--out', outDir];
  if (options.seed !== undefined) numberInRange('seed', options.seed, 0, 2 ** 32 - 1, true);
  for (const key of ['duration', 'bpm', 'seed']) {
    if (options[key] !== undefined) args.push('--' + key, String(options[key]));
  }
  onProgress?.('Synthesizing the score and effects · 48 kHz stereo');
  const env = { ...process.env, FFMPEG_PATH: ffmpegPath(), PYTHONUTF8: '1' };
  try {
    const { stdout } = await execute(python, args, { env, windowsHide: true, signal });
    return { mode: 'audio', sheet: events, ...JSON.parse(stdout) };
  } catch (err) {
    throw new Error(err.stderr?.trim().split('\n').at(-1) || err.message, { cause: err });
  }
}
