/**
 * Use runQA for an end-to-end audit. Pass both HTML and the encoded film to
 * check live text at the delivered resolution and motion on the actual encode.
 * The original synchronous stills and metadata checks remain available.
 */
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { ASPECT_PRESETS } from './core/safezone.js';
import { layout } from './segments.mjs';
import { auditAudioFile, auditMotion, auditVideoFile } from './qa-media.mjs';
import { auditScene } from './qa-scene.mjs';

export { auditAudioFile, auditMotion, auditVideoFile, auditScene };
export { lintDeterminism, lintScene } from './qa-scene.mjs';
export { createMotionAudit, detectFrameSpikes, detectPops } from './qa-motion.mjs';

const PNG = Buffer.from('89504e470d0a1a0a', 'hex');
export function auditStillsDirectory(stillsDir, { width, height } = {}) {
  const dir = resolve(stillsDir);
  if (!statSync(dir, { throwIfNoEntry: false })?.isDirectory()) {
    return { ok: false, errors: [`Stills directory not found: ${dir}`], warnings: [], files: [] };
  }
  const files = readdirSync(dir).filter((f) => /\.png$/i.test(f)).sort();
  const errors = [], warnings = [];
  if (!files.length) errors.push('No PNG stills found.');
  let prevHash, duplicates = 0;
  for (const file of files) {
    const buf = readFileSync(join(dir, file));
    if (buf.length < 45 || !buf.subarray(0, 8).equals(PNG) || buf.toString('ascii', 12, 16) !== 'IHDR' ||
        buf.toString('ascii', buf.length - 8, buf.length - 4) !== 'IEND') {
      errors.push(`${file} is not a complete PNG.`);
      continue;
    }
    width ??= buf.readUInt32BE(16);
    height ??= buf.readUInt32BE(20);
    if (!width || !height || width !== buf.readUInt32BE(16) || height !== buf.readUInt32BE(20)) {
      errors.push(`${file} does not match the expected ${width}×${height} dimensions.`);
    }
    if (buf.length < 4096) warnings.push(`${file} is very small (${buf.length} bytes), possibly blank.`);
    const hash = createHash('sha256').update(buf).digest('hex');
    if (hash === prevHash) duplicates++;
    prevHash = hash;
  }
  if (duplicates && duplicates >= Math.floor(files.length / 2)) {
    errors.push(`Too many identical consecutive stills (${duplicates}/${files.length}). Animation may be frozen.`);
  }
  return { ok: !errors.length, errors, warnings, files, width, height };
}

function inferAspect({ aspect, platform }, stream) {
  if (aspect) return aspect;
  if (stream) {
    const match = Object.keys(ASPECT_PRESETS).find((key) => {
      const [w, h] = key.split(':').map(Number);
      return stream.width * h === stream.height * w;
    });
    if (match) return match;
  }
  return layout({ platform }).aspect;
}

export async function runQA(options = {}) {
  const { inputHtml, video, audio, duration, fps, onProgress, signal } = options;
  const dir = options.dir || (!inputHtml && !video && !audio ? 'out/stills_clean' : undefined);
  const report = { ok: false, errors: [], warnings: [] };
  for (const [name, value] of Object.entries({ fps, duration })) {
    if (value != null && (!Number.isFinite(value) || value <= 0)) {
      report.errors.push(`Expected positive ${name}.`);
      return report;
    }
  }
  async function check(name, action) {
    signal?.throwIfAborted();
    onProgress?.(`QA · ${name}`);
    try {
      report[name] = await action();
    } catch (err) {
      report[name] = { ok: false, errors: [err.message] };
    }
    for (const field of ['errors', 'warnings']) {
      for (const item of report[name][field] || []) report[field].push(`${name}: ${item}`);
    }
    return report[name];
  }
  if (dir) await check('stills', () => auditStillsDirectory(dir, options));
  if (video) {
    const metadata = await check('video', () => auditVideoFile(video, options));
    const { stream, fps: rate, audio: embedded } = metadata;
    if (rate > 0) {
      await check('motion', () => auditMotion({ video, fps: rate, expectedFrames: Number(stream.nb_frames), onProgress, signal }));
    }
    if (embedded) await check('embeddedAudio', () => auditAudioFile(video, { stream: embedded, stem: false, signal }));
  }
  const stream = report.video?.stream;
  const settings = report.video?.settings;
  const seconds = Number(stream?.duration) || duration;
  if (inputHtml) {
    await check('scene', () => auditScene({
      ...options, aspect: inferAspect(options, stream), video: stream && video,
      platform: options.platform ?? settings?.platform, ss: options.ss ?? settings?.ss,
      fps: report.video?.fps || fps, duration: seconds,
      width: stream?.width ?? options.width, height: stream?.height ?? options.height,
    }));
  }
  if (audio) {
    await check('audio', () => auditAudioFile(audio, {
      duration: seconds ?? report.scene?.duration, stem: options.stem, signal,
    }));
  }
  report.ok = !report.errors.length;
  return report;
}
