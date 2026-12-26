/** Parallel, frame-addressable rendering. Each worker reuses one isolated Chromium
 * page and starts an independent x264 stream at each segment boundary. */
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { availableParallelism, totalmem } from 'node:os';
import { basename, dirname, extname, join, resolve } from 'node:path';
import { findFfprobeBinary } from './cdp.mjs';
import { openStage } from './stage.mjs';
import { muxProject, validateMix } from './loudness.mjs';
import { ffmpeg, ffmpegPath, probe, produceMp4, requireFile } from './media.mjs';
import { concatList, numberInRange, patchSource, planSegments, RENDER_TAG, renderSettings, verifyVideo } from './segments.mjs';

function encoderArgs({ mode, fps, width, height, sub }, file) {
  // Select only complete shutter intervals. A bare fps filter can reuse samples
  // from the preceding frame and give every segment a different leading exposure.
  const filters = [
    ...(sub > 1 ? [`tmix=frames=${sub}`, `select='eq(mod(n,${sub}),${sub - 1})'`, `settb=1/${fps}`, 'setpts=N'] : []),
    `scale=${width}:${height}:flags=lanczos:in_range=full:out_range=tv:out_color_matrix=bt709`,
    'setsar=1', 'format=yuv420p', 'setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709',
  ];
  return [
    '-hide_banner', '-v', 'error', '-nostdin', '-filter_threads', '2',
    '-f', 'image2pipe', '-framerate', String(fps * sub), '-threads', '1', '-c:v', 'png', '-i', 'pipe:0',
    '-vf', filters.join(','), '-an', '-r', String(fps), '-c:v', 'libx264', '-profile:v', 'high',
    '-preset', mode === 'master' ? 'slow' : 'fast', '-crf', mode === 'master' ? '14' : '18',
    // Closed segments with DTS == PTS let the concat demuxer trim at exact packet
    // boundaries. Bound encoder memory independently of CPU count and worker count.
    '-bf', '0', '-refs', '3', '-threads', '4', '-x264-params', 'open-gop=0:rc-lookahead=16',
    '-pix_fmt', 'yuv420p', '-color_range', 'tv', '-colorspace', 'bt709', '-color_primaries', 'bt709',
    '-color_trc', 'bt709', '-video_track_timescale', String(fps * 1000), file,
  ];
}

async function encode(stage, config, part, signal, onFrame) {
  const { fps, sub } = config;
  const enc = spawn(ffmpegPath(), encoderArgs(config, part.file), {
    stdio: ['pipe', 'ignore', 'pipe'], windowsHide: true, signal,
  });
  let failure, diagnostic = '';
  const done = new Promise(resolve => enc.once('close', resolve));
  enc.stderr.on('data', chunk => { diagnostic = (diagnostic + chunk).slice(-1800); });
  enc.on('error', error => { failure = error; });
  enc.stdin.on('error', error => { failure ??= error; });
  try {
    for (let frame = part.start; frame < part.end; frame++) {
      for (let sample = 0; sample < sub; sample++) {
        signal.throwIfAborted();
        const png = await stage.seekAndCapture((frame + 0.5 * sample / sub) / fps);
        if (failure) throw failure;
        // The callback provides backpressure and rejects even on a mid-write EPIPE.
        await new Promise((resolve, reject) => enc.stdin.write(png, error => error ? reject(error) : resolve()));
      }
      onFrame();
    }
    enc.stdin.end();
    const code = await done;
    if (code !== 0 || failure) throw failure || new Error(`FFmpeg exited with code ${code}`);
  } catch (error) {
    enc.kill('SIGKILL');
    await done;
    throw new Error(`Frames [${part.start}, ${part.end}) failed: ${error.message} ${diagnostic.trim()}`, { cause: error });
  }
}

async function renderSegments(inputHtml, config, parts, { jobs, signal, onProgress }, firstStage) {
  const { width, height, ss, fps } = config;
  const memoryJobs = Math.max(1, Math.floor(totalmem() / (3e9 + width * height * ss * ss * 200)));
  const count = Math.min(parts.length, jobs ?? Math.min(3, memoryJobs, availableParallelism()));
  const first = parts[0].start, last = parts.at(-1).end;
  const total = last - first;
  let cursor = 0, frames = 0, update = 0;
  const started = Date.now();
  update = started + 2000;
  const cancel = new AbortController();
  const stop = signal ? AbortSignal.any([signal, cancel.signal]) : cancel.signal;
  onProgress?.(`${width}×${height} @ ${fps} fps · ${count} worker(s) · ${parts.length} segment(s) · frames [${first}, ${last})`);
  function progress() {
    frames++;
    const now = Date.now();
    if (now < update && frames < total) return;
    const eta = Math.ceil((now - started) / frames * (total - frames) / 1000);
    onProgress?.(`${frames}/${total} frames · ${Math.round(100 * frames / total)}% · ${eta}s left`);
    update = now + 2000;
  }
  async function worker(_, index) {
    let stage;
    try {
      stop.throwIfAborted();
      stage = (index === 0 && firstStage) || await openStage({ inputHtml, ...config });
      while (cursor < parts.length) {
        stop.throwIfAborted();
        await encode(stage, config, parts[cursor++], stop, progress);
      }
    } catch (err) {
      cancel.abort(err);
      throw err;
    } finally {
      if (stage !== firstStage) await stage?.close();
    }
  }
  const results = await Promise.allSettled(Array.from({ length: count }, worker));
  stop.throwIfAborted();
  const failed = results.find(r => r.status === 'rejected');
  if (failed) throw failed.reason;
  return count;
}

function assemble(parts, config, file, temp, original, source) {
  const list = join(temp, 'join.ffconcat');
  if (source) {
    const [newStream] = probe(parts[0].file).streams;
    if (!source.video.extradata_hash || newStream.extradata_hash !== source.video.extradata_hash) {
      throw new Error('Incompatible H.264 headers. Patch with the same FFmpeg / x264 build as the original.');
    }
  }
  writeFileSync(list, concatList(parts, config, original));
  // Disabling automatic Annex B conversion preserves the exact NAL packet bytes.
  // Preserve timestamps too — otherwise AAC priming shifts the picture by 1024 samples.
  ffmpeg([
    '-copyts', '-f', 'concat', '-safe', '0', '-auto_convert', '0', '-i', list,
    ...(source?.audio ? ['-i', original, '-map', '0:v:0', '-map', '1:a:0'] : ['-map', '0:v:0']),
    '-c', 'copy', '-metadata', 'comment=' + RENDER_TAG + JSON.stringify(config),
    '-video_track_timescale', String(config.fps * 1000), '-movie_timescale', '48000', '-movflags', '+faststart', file,
  ], 'Lossless segment join');
  const { streams } = probe(file);
  verifyVideo(streams[0], config);
  if (source?.audio && (streams[1]?.nb_frames !== source.audio.nb_frames ||
      streams[1]?.duration_ts !== source.audio.duration_ts || streams[1]?.start_time !== source.audio.start_time)) {
    throw new Error('Splice changed the original audio timing.');
  }
}

async function stills(inputHtml, config, { duration, signal, onProgress }, outDir) {
  let times;
  const { mode, width, height } = config;
  for (const name of ['clean', 'safezone']) {
    const dir = join(outDir, 'stills_' + name);
    const safezone = name === 'safezone';
    mkdirSync(dir, { recursive: true });
    const stage = await openStage({ inputHtml, ...config, safezone });
    try {
      if (!times) {
        duration ??= await stage.evaluate('window.ZK?.duration ?? 15');
        numberInRange('duration', duration, 0.5 / config.fps, 86400);
        times = Array.from({ length: 12 }, (_, i) => (i + 0.35) * duration / 12);
      }
      onProgress?.(`Capturing ${times.length} ${name} stills`);
      for (const [i, time] of times.entries()) {
        signal?.throwIfAborted();
        writeFileSync(join(dir, `still_${String(i + 1).padStart(2, '0')}.png`), await stage.seekAndCapture(time));
      }
    } finally {
      await stage.close();
    }
    ffmpeg(['-framerate', '1', '-start_number', '1', '-i', join(dir, 'still_%02d.png'),
      '-vf', 'scale=540:-1:flags=lanczos,tile=4x3:padding=12:margin=16:color=0x16161A',
      '-frames:v', '1', '-update', '1', join(outDir, safezone ? 'contact-sheet-safezone.png' : 'contact-sheet.png')],
    'Contact sheet');
  }
  return { mode, width: Math.round(width * config.ss), height: Math.round(height * config.ss), times,
    contactSheet: join(outDir, 'contact-sheet.png'), safezoneSheet: join(outDir, 'contact-sheet-safezone.png') };
}

export async function renderProject(options = {}) {
  const { mode = 'stills', onProgress, outFile, bgm, sfx } = options;
  if (options.jobs !== undefined) numberInRange('jobs', options.jobs, 1, 64, true);
  const inputHtml = requireFile(options.inputHtml, '--input');
  const outDir = resolve(options.outDir || 'out');
  const patch = mode === 'patch';
  const original = patch ? requireFile(options.video, '--video') : null;
  const source = patch ? patchSource(original, options) : null;
  const config = source?.config ?? renderSettings({ ...options, mode });
  const { aspect, fps, width, height, segmentFrames } = config;
  ffmpegPath();
  if (mode === 'stills') return stills(inputHtml, config, options, outDir);
  if (!findFfprobeBinary()) throw new Error('Install ffprobe or set FFPROBE_PATH before rendering.');
  if (patch && (bgm || sfx)) throw new Error('Patch preserves audio. Use mux to change the soundtrack.');
  const mix = bgm || sfx ? validateMix({ ...options, audioCodec: options.audioCodec ?? 'aac' }) : null;
  const target = resolve(outFile || (patch
    ? join(options.outDir || dirname(original), basename(original, extname(original)) + '-patched.mp4')
    : join(outDir, `${mode}-${aspect.replace(':', 'x')}-${fps}fps.mp4`)));
  if ([inputHtml, original, mix?.bgm, mix?.sfx].includes(target)) throw new Error('Choose an output path separate from the input files.');

  return produceMp4(target, async (file, temp) => {
    let parts, jobs, firstStage;
    try {
      if (!patch && options.duration === undefined) {
        // Share the exported film clock with audio and QA. Reuse this page as worker zero.
        firstStage = await openStage({ inputHtml, ...config });
        const duration = await firstStage.evaluate('window.ZK?.duration ?? 15');
        numberInRange('duration', duration, 0.5 / fps, 86400);
        config.totalFrames = Math.round(duration * fps);
      }
      parts = source?.parts ?? planSegments(config);
      for (const p of parts) p.file = join(temp, `segment-${p.start}.mp4`);
      jobs = await renderSegments(inputHtml, config, parts, options, firstStage);
    } finally {
      await firstStage?.close();
    }
    const { totalFrames } = config;
    onProgress?.('Joining segments and checking the stream');
    const silent = mix ? join(temp, 'silent.mp4') : file;
    assemble(parts, config, silent, temp, original, source);
    const result = { mode, width, height, fps, totalFrames, segmentFrames, jobs, segments: parts.length,
      renderedFrames: parts.at(-1).end - parts[0].start };
    if (patch) result.range = { from: parts[0].start / fps, to: parts.at(-1).end / fps };
    if (mix) {
      const { audioCodec, lufs, truePeak } = await muxProject({ video: silent, ...mix, outFile: file, onProgress });
      result.audio = { audioCodec, lufs, truePeak };
    }
    return result;
  });
}
