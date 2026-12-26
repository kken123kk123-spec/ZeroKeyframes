import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { basename, resolve } from 'node:path';
import { ffmpegPath, probe } from './media.mjs';
import { RENDER_TAG, parseSettings } from './segments.mjs';
import { measureLoudness } from './loudness.mjs';
import { createMotionAudit, SAMPLE_WIDTH, SAMPLE_HEIGHT } from './qa-motion.mjs';

function metadata(path) {
  if (!existsSync(path)) throw new Error(`Media not found: ${path}`);
  return probe(path, ['-show_entries',
    'stream=codec_type,codec_name,profile,pix_fmt,color_range,color_space,color_transfer,color_primaries,' +
    'width,height,avg_frame_rate,r_frame_rate,nb_frames,start_time,duration,sample_rate,channels:' +
    'stream_disposition=attached_pic:format_tags=comment']);
}

function ratio(str) {
  const [n, d] = String(str).split('/').map(Number);
  return d ? n / d : 0;
}

export function auditVideoFile(path, { fps, duration, aspect, width, height } = {}) {
  const errors = [];
  let streams, format;
  try {
    ({ streams, format } = metadata(path));
  } catch (error) {
    return { ok: false, errors: [error.message] };
  }
  const stream = streams.find((s) => s.codec_type === 'video' && !s.disposition?.attached_pic);
  const audio = streams.find((s) => s.codec_type === 'audio');
  if (!stream) return { ok: false, errors: ['No video stream found.'] };

  for (const [field, expected] of Object.entries({
    codec_name: 'h264', profile: 'High', pix_fmt: 'yuv420p', color_range: 'tv',
    color_space: 'bt709', color_transfer: 'bt709', color_primaries: 'bt709',
  })) {
    if (stream[field] !== expected) errors.push(`Expected ${field}=${expected}, got ${stream[field] ?? 'unspecified'}.`);
  }

  const rate = ratio(stream.avg_frame_rate) || ratio(stream.r_frame_rate);
  if (!(rate > 0)) errors.push('Invalid stream frame rate.');
  if (fps != null && Math.abs(rate - fps) > 0.001) errors.push(`Expected ${fps} fps, got ${rate}.`);
  if (aspect && Math.abs(stream.width / stream.height - ratio(aspect.replace(':', '/'))) > 1e-4) {
    errors.push(`Expected aspect ${aspect}, got ${stream.width}×${stream.height}.`);
  }
  if ((width && width !== stream.width) || (height && height !== stream.height)) {
    errors.push(`Expected ${width}×${height}, got ${stream.width}×${stream.height}.`);
  }
  const frames = Number(stream.nb_frames);
  if (duration != null && rate && frames !== Math.round(duration * (fps ?? rate))) {
    errors.push(`Expected ${Math.round(duration * (fps ?? rate))} video frames, got ${stream.nb_frames}.`);
  }
  if (audio) {
    const drift = Math.abs(Number(stream.duration) - Number(audio.duration));
    const offset = Math.abs(Number(stream.start_time) - Number(audio.start_time));
    if (!(drift <= Math.max(1 / rate, 0.024)) || !(offset <= 0.024)) {
      errors.push(`A/V sync error. Offset ${offset.toFixed(4)}s, duration mismatch ${drift.toFixed(4)}s.`);
    }
  }
  let settings;
  const tag = format?.tags?.comment;
  if (tag?.startsWith(RENDER_TAG)) {
    try {
      settings = parseSettings(tag);
      if (settings.totalFrames !== frames || settings.width !== stream.width || settings.height !== stream.height || settings.fps !== rate) {
        errors.push('Stream does not match its saved ZeroKeyframes render settings.');
      }
    } catch {
      errors.push('Invalid ZeroKeyframes render metadata.');
    }
  }
  return { ok: !errors.length, errors, stream, audio, fps: rate, settings };
}

// One decoder per sweep. Never buffer an entire film or soundtrack in Node.
// For HTML scenes the producer yields scaled PNGs without touching the disk.
async function decode(args, consume, { producer, signal }) {
  signal?.throwIfAborted();
  const ffmpeg = ffmpegPath();
  const proc = spawn(ffmpeg, ['-hide_banner', '-v', 'error', '-xerror', ...args, 'pipe:1'], {
    signal, windowsHide: true, stdio: [producer ? 'pipe' : 'ignore', 'pipe', 'pipe'],
  });
  let failure, stderr = '';
  const done = new Promise((res) => proc.once('close', res));
  proc.on('error', (err) => { failure = err; });
  proc.stderr.on('data', (chunk) => { stderr = (stderr + chunk).slice(-2000); });
  proc.stdin?.on('error', (err) => { failure = err; });
  const feed = async () => {
    if (!producer) return;
    for await (const png of producer) {
      if (failure) throw failure;
      await new Promise((res, rej) => proc.stdin.write(png, (err) => err ? rej(err) : res()));
    }
    proc.stdin.end();
  };
  const read = async () => {
    for await (const chunk of proc.stdout) consume(chunk);
  };
  try {
    await Promise.all([feed(), read()]);
    const code = await done;
    if (failure || code !== 0) throw new Error(stderr || failure?.message || `Decoder exited ${code}.`);
  } catch (err) {
    proc.kill('SIGKILL');
    await done;
    signal?.throwIfAborted();
    throw new Error(`Media scan failed: ${stderr.trim() || err.message}`);
  }
}

export async function auditMotion({ video, producer, fps, expectedFrames, onProgress, signal }) {
  const audit = createMotionAudit(fps);
  const size = SAMPLE_WIDTH * SAMPLE_HEIGHT * 3;
  let frame = Buffer.allocUnsafe(size), offset = 0, frames = 0;
  const source = video
    ? ['-i', resolve(video)]
    : ['-f', 'image2pipe', '-c:v', 'png', '-framerate', String(fps), '-i', 'pipe:0'];
  await decode([
    ...source, '-map', '0:V:0', '-vf', `scale=${SAMPLE_WIDTH}:${SAMPLE_HEIGHT}:flags=area`,
    '-fps_mode', 'passthrough', '-pix_fmt', 'rgb24', '-f', 'rawvideo',
  ], (chunk) => {
    let cursor = 0;
    while (cursor < chunk.length) {
      const n = chunk.copy(frame, offset, cursor, cursor + size - offset);
      cursor += n;
      offset += n;
      if (offset === size) {
        audit.push(frame);
        frame = Buffer.allocUnsafe(size);
        offset = 0;
        if (++frames % 600 === 0) onProgress?.(`QA · motion ${frames}/${expectedFrames || '?'}`);
      }
    }
  }, { producer, signal });
  const report = audit.finish();
  if (offset || (expectedFrames && frames !== expectedFrames)) {
    report.ok = false;
    report.errors.push(`Motion scan incomplete. Decoded ${frames} of ${expectedFrames} frames.`);
  }
  return report;
}

// Estimate the level surviving mono playback on a small speaker. Two 180 Hz
// high-pass stages suppress sub-bass, a 4.5 kHz low-pass rejects bright hiss.
function audioMeter() {
  const rate = 48000;
  const high = Math.exp(-2 * Math.PI * 180 / rate);
  const low = Math.exp(-2 * Math.PI * 4500 / rate);
  let bass1 = 0, bass2 = 0, band = 0, energy = 0, mids = 0, samples = 0;
  let left, right, firstLeft, firstRight, tail = Buffer.alloc(0);
  function consume(data) {
    if (tail.length) data = Buffer.concat([tail, data]);
    let i = 0;
    for (; i + 8 <= data.length; i += 8) {
      left = data.readFloatLE(i);
      right = data.readFloatLE(i + 4);
      if (samples++ === 0) {
        firstLeft = left;
        firstRight = right;
      }
      const mono = (left + right) * 0.5;
      bass1 = high * bass1 + (1 - high) * mono;
      bass2 = high * bass2 + (1 - high) * (mono - bass1);
      band = low * band + (1 - low) * (mono - bass1 - bass2);
      energy += 0.5 * (left * left + right * right);
      mids += band * band;
    }
    tail = data.subarray(i);
  }
  function finish() {
    if (!samples || tail.length) throw new Error('Missing or incomplete decoded audio.');
    return {
      seconds: samples / rate, silent: energy === 0,
      seam: Math.max(Math.abs(left - firstLeft), Math.abs(right - firstRight)),
      mobileDb: 10 * Math.log10((mids + 1e-12) / (energy + 1e-12)),
    };
  }
  return { consume, finish };
}

export async function auditAudioFile(path, { duration, stem, stream, signal } = {}) {
  const errors = [];
  stem ??= /^sfx-only\.wav$/i.test(basename(path));
  stream ??= metadata(path).streams.find((s) => s.codec_type === 'audio');
  if (!stream) return { ok: false, errors: ['No audio stream found.'] };
  const meter = audioMeter();
  // MP4 AAC often has up to 1023 trailing samples of encoder padding.
  const trim = Number(stream.duration) > 0 ? ['-t', stream.duration] : [];
  await decode(['-i', resolve(path), '-map', '0:a:0', ...trim, '-ar', '48000', '-ac', '2', '-f', 'f32le'], meter.consume, { signal });
  const { seconds, seam, mobileDb, silent } = meter.finish();
  // Silence is valid on a separate stem if the film has no effect cues.
  const repeat = seconds < 0.4 ? Math.ceil(1 / seconds) - 1 : 0;
  const { lufs, truePeak } = silent ? { lufs: null, truePeak: null } : measureLoudness(path, { repeat });
  if (duration != null && Math.abs(seconds - duration) > (stream.codec_name === 'aac' ? 0.024 : 1 / 48000)) {
    errors.push(`Expected ${duration}s of audio, got ${seconds}s.`);
  }
  if (!stem && silent) errors.push('Silent programme audio. Check the score or BGM input.');
  if (!stem && !silent && !(Math.abs(lufs + 14) <= 0.300001)) errors.push(`Expected -14 ± 0.3 LUFS, got ${lufs} LUFS.`);
  if (!silent && !(truePeak <= -1)) errors.push(`True peak ${truePeak} dBTP exceeds -1 dBTP.`);
  if (!(seam < 0.03)) errors.push(`Audio loop seam jump ${seam.toFixed(4)} exceeds 0.03 full scale.`);
  if (!stem && !(mobileDb >= -15)) errors.push(`Weak mobile midrange (${mobileDb.toFixed(1)} dB relative to stereo mix).`);
  return { ok: !errors.length, errors, stem, silent, lufs, truePeak, seconds, seam, mobileDb };
}
