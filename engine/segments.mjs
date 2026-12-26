import { isAbsolute } from 'node:path';
import { ASPECT_PRESETS, SAFE_ZONES } from './core/safezone.js';
import { probe } from './media.mjs';

// Patch metadata travels with the MP4. No local paths, cached segments or job count.
export const RENDER_TAG = 'ZeroKeyframes/1 ';

export function numberInRange(name, value, min, max, integer = false) {
  if (!Number.isFinite(value) || value < min || value > max || (integer && !Number.isInteger(value))) {
    throw new Error(`--${name} must be ${integer ? 'an integer' : 'a number'} between ${min} and ${max}.`);
  }
  return value;
}

export function layout({ aspect, platform } = {}) {
  if (platform !== undefined && !Object.hasOwn(SAFE_ZONES, platform)) {
    throw new Error(`Unknown --platform. Choose ${Object.keys(SAFE_ZONES).join(', ')}.`);
  }
  aspect ??= ({
    'reels-916': '9:16', reels: '9:16', douyin: '9:16', 'xhs-916': '9:16',
    'yt-169': '16:9', youtube: '16:9', 'x-169': '16:9', 'x-square': '1:1',
  })[platform] || '3:4';
  if (!Object.hasOwn(ASPECT_PRESETS, aspect)) throw new Error('Choose --aspect 3:4, 9:16, 1:1 or 16:9.');
  return { aspect, platform: platform || ASPECT_PRESETS[aspect].defaultPlatform };
}

export function renderSettings(options) {
  const { mode, duration = 15, ss = 1, segment = 2 } = options;
  if (!['master', 'preview', 'stills'].includes(mode)) throw new Error(`Unknown render mode: ${mode}`);
  const { aspect, platform } = layout(options);
  const master = mode === 'master';
  const fps = numberInRange('fps', options.fps ?? (master ? 60 : 30), 1, 240, true);
  const sub = numberInRange('sub', options.sub ?? options.subframes ?? (master ? 2 : 1), 1, 16, true);
  const [width, height] = ASPECT_PRESETS[aspect][master ? 'master' : 'preview'];
  numberInRange('ss', ss, 1, 4);
  numberInRange('duration', duration, 0.5 / fps, 86400);
  numberInRange('segment', segment, 1 / fps, 3600);
  const totalFrames = Math.round(duration * fps);
  const segmentFrames = Math.round(segment * fps);
  return { mode, aspect, platform, width, height, fps, sub, ss, segmentFrames, totalFrames };
}

/** Half-open frame ranges. Round tiny binary fractions at exact boundaries before floor/ceil. */
export function planSegments({ totalFrames, fps, segmentFrames }, from = 0, to = totalFrames / fps) {
  if (![totalFrames, fps, segmentFrames].every(n => Number.isSafeInteger(n) && n > 0)) {
    throw new Error('Expected positive frame count, frame rate and segment size.');
  }
  if (!Number.isFinite(from) || !Number.isFinite(to) || from < 0 || from >= to || to > totalFrames / fps + 1e-9) {
    throw new Error(`Choose 0 ≤ --from < --to ≤ ${totalFrames / fps} seconds.`);
  }
  const first = Math.floor((from * fps + 1e-8) / segmentFrames) * segmentFrames;
  const end = Math.min(totalFrames, Math.ceil((to * fps - 1e-8) / segmentFrames) * segmentFrames);
  if (first >= end) throw new Error('Patch interval is too small.');
  const parts = [];
  for (let start = first; start < end; start += segmentFrames) {
    parts.push({ start, end: Math.min(end, start + segmentFrames) });
  }
  return parts;
}

export function verifyVideo(stream, { width, height, fps, totalFrames }) {
  if (!stream || stream.codec_name !== 'h264' || stream.profile !== 'High' || stream.pix_fmt !== 'yuv420p' ||
      stream.color_range !== 'tv' || stream.color_space !== 'bt709' || stream.color_transfer !== 'bt709' || stream.color_primaries !== 'bt709' ||
      stream.width !== width || stream.height !== height || stream.has_b_frames !== 0 ||
      stream.time_base !== `1/${fps * 1000}` || stream.avg_frame_rate !== `${fps}/1` || +stream.nb_frames !== totalFrames ||
      +stream.start_time !== 0 || Math.abs(+stream.duration - totalFrames / fps) > 0.00001) {
    throw new Error(`Stream verification failed. Expected ${width}×${height} High / yuv420p / bt709, ${totalFrames} frames at ${fps} fps starting at zero.`);
  }
}

export function parseSettings(tag) {
  if (!tag?.startsWith(RENDER_TAG)) throw new Error('Expected ZeroKeyframes segment metadata.');
  const raw = JSON.parse(tag.slice(RENDER_TAG.length));
  const config = renderSettings({ ...raw, duration: raw.totalFrames / raw.fps, segment: raw.segmentFrames / raw.fps });
  for (const [key, value] of Object.entries(config)) {
    if (raw[key] !== value || config.mode === 'stills') throw new Error('Invalid ZeroKeyframes segment metadata.');
  }
  return config;
}

export function patchSource(file, options) {
  const { format, streams } = probe(file);
  const tag = format.tags?.comment;
  if (!tag?.startsWith(RENDER_TAG)) {
    throw new Error('Missing segment metadata. Use an original ZeroKeyframes preview/master MP4, including muxed or patched versions.');
  }
  const config = parseSettings(tag);
  const video = streams.find(s => s.codec_type === 'video');
  verifyVideo(video, config);
  const expected = { ...config, duration: config.totalFrames / config.fps, segment: config.segmentFrames / config.fps };
  for (const key of ['aspect', 'platform', 'fps', 'ss', 'sub', 'segment', 'duration']) {
    const requested = options[key];
    if (requested === undefined) continue;
    const same = ['duration', 'segment'].includes(key)
      ? Math.round(requested * config.fps) === Math.round(expected[key] * config.fps)
      : requested === expected[key];
    if (!same) {
      throw new Error(`Patch --${key} must match the original (${expected[key]}). Omit it to inherit the saved value.`);
    }
  }
  if (options.from === undefined || options.to === undefined) throw new Error('patch requires --from and --to in seconds.');
  const parts = planSegments(config, options.from, options.to);
  const end = parts.at(-1).end;
  if (end < config.totalFrames) {
    const at = Math.ceil(end * 1e6 / config.fps) / 1e6;
    const { packets } = probe(file, ['-read_intervals', `${at}%+#1`, '-select_streams', 'v:0',
      '-show_entries', 'packet=pts_time,flags']);
    if (!packets?.[0]?.flags.includes('K') || Math.abs(+packets[0].pts_time - end / config.fps) > 1e-5) {
      throw new Error('Unsafe splice. No independent keyframe at the start of the retained tail.');
    }
  }
  return { config, parts, video, audio: streams.find(s => s.codec_type === 'audio') };
}

// Express durations as differences of absolute microseconds. Independent rounding
// of each short segment accumulates drift over thousands of joins.
export function concatList(parts, { fps, totalFrames }, original) {
  const time = frame => Math.round(frame * 1e6 / fps);
  const lines = ['ffconcat version 1.0'];
  function add(file, start, end, source = false) {
    if (start === end) return;
    if (/[\r\n]/.test(file)) throw new Error('Cannot splice a filename containing a newline.');
    // Explicit file protocol prevents drive letters being resolved relative to the list.
    const path = process.platform === 'win32' && isAbsolute(file) ? 'file:' + file.replaceAll('\\', '/') : file;
    lines.push(`file '${path.replaceAll("'", "'\\''")}'`);
    if (source && start > 0) lines.push(`inpoint ${Math.ceil(start * 1e6 / fps)}us`);
    if (source && end < totalFrames) lines.push(`outpoint ${Math.floor(end * 1e6 / fps)}us`);
    lines.push(`duration ${time(end) - time(start)}us`);
  }
  if (original) add(original, 0, parts[0].start, true);
  for (const p of parts) add(p.file, p.start, p.end);
  if (original) add(original, parts.at(-1).end, totalFrames, true);
  return lines.join('\n') + '\n';
}
