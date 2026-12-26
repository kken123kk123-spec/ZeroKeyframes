import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, renameSync, rmSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { findFfmpegBinary, findFfprobeBinary } from './cdp.mjs';

export function requireFile(path, label) {
  if (!path || !statSync(resolve(path), { throwIfNoEntry: false })?.isFile()) {
    throw new Error(path ? `${label} not found: ${path}` : `${label} is required.`);
  }
  return resolve(path);
}

export function ffmpegPath() {
  const path = findFfmpegBinary();
  if (!path) throw new Error('FFmpeg not found. Install FFmpeg with libx264 or set FFMPEG_PATH.');
  return path;
}

export function run(binary, args, label) {
  const result = spawnSync(binary, args, {
    encoding: 'utf8', windowsHide: true, maxBuffer: 8 * 1024 * 1024,
  });
  if (result.status !== 0) {
    const reason = result.error?.message || result.stderr?.trim().slice(-1800) || result.signal;
    throw new Error(`${label} failed: ${reason}`);
  }
  return result;
}

export function ffmpeg(args, label = 'FFmpeg') {
  return run(ffmpegPath(), ['-hide_banner', '-nostdin', '-v', 'error', '-y', ...args], label);
}

export function probe(file, args = ['-show_streams', '-show_format', '-show_data_hash', 'sha256']) {
  const path = findFfprobeBinary();
  if (!path) throw new Error('ffprobe not found. Install FFmpeg and ffprobe, or set FFPROBE_PATH.');
  return JSON.parse(run(path, ['-v', 'error', '-of', 'json', ...args, resolve(file)], 'ffprobe').stdout);
}

// Stage on the target volume. A failed encode or probe must leave an existing film intact.
export async function produceMp4(target, produce) {
  target = resolve(target);
  if (!/\.mp4$/i.test(target)) throw new Error('Choose an .mp4 output file.');
  mkdirSync(dirname(target), { recursive: true });
  const temp = mkdtempSync(join(dirname(target), '.zk-'));
  try {
    const file = join(temp, 'result.mp4');
    const details = await produce(file, temp);
    renameSync(file, target);
    return { ...details, output: target };
  } finally {
    rmSync(temp, { recursive: true, force: true, maxRetries: 3 });
  }
}
