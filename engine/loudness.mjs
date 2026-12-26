import { basename, dirname, extname, join, resolve } from 'node:path';
import { ffmpeg, ffmpegPath, probe, produceMp4, requireFile, run } from './media.mjs';

const RATE = 48000;
const METER = 'loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json';

function measure(inputs, filters) {
  const { stderr } = run(ffmpegPath(), [
    '-nostdin', '-hide_banner', '-nostats', ...inputs,
    '-filter_complex', filters + METER + '[meter]', '-map', '[meter]', '-f', 'null', '-',
  ], 'Loudness measurement');
  const match = stderr.match(/\{\s*"input_i"[^{}]+\}/);
  if (!match) throw new Error('No loudnorm reading. Check the audio stream and FFmpeg filters.');
  const meter = JSON.parse(match[0]);
  const reading = value => value === '-inf' ? -Infinity : Number(value);
  return { lufs: reading(meter.input_i), truePeak: reading(meter.input_tp) };
}

export function measureLoudness(path, { repeat = 0 } = {}) {
  if (!Number.isSafeInteger(repeat) || repeat < 0) throw new Error('Expected a nonnegative repeat count.');
  const loop = repeat ? ['-stream_loop', String(repeat)] : [];
  return measure([...loop, '-i', resolve(path)], '[0:a:0]');
}

function masterTrack({ bgm, sfx, gain, audioCodec, seconds, temp, onProgress }) {
  const samples = Math.round(seconds * RATE);
  // Meter tiny loops over a full second without changing the delivered sample count.
  const repeat = samples < RATE * 0.4 ? Math.ceil(RATE / samples) - 1 : 0;
  const inputs = ['-stream_loop', '-1', '-i', bgm];
  const clock = `aresample=${RATE},aformat=sample_fmts=fltp:channel_layouts=stereo,atrim=end_sample=${samples},asetpts=N/SR/TB`;
  let mix = `[0:a:0]${clock},volume=${gain},`;
  if (sfx) {
    inputs.push('-i', sfx);
    mix = mix.slice(0, -1) + `[music];[1:a:0]${clock}[fx];[music][fx]amix=inputs=2:duration=first:normalize=0,`;
  }

  onProgress?.('Measuring the stereo mix');
  const original = measure(inputs, mix + (repeat ? `aloop=loop=${repeat}:size=${samples},` : ''));
  if (!Number.isFinite(original.lufs)) throw new Error('No measurable audio in the mix. Check the track and gain.');
  let db = -14 - original.lufs;
  let ceiling = audioCodec === 'aac' ? -1.8 : -1.35;
  const track = join(temp, 'master.m4a');
  const codec = audioCodec === 'aac' ? ['-c:a', 'aac', '-b:a', '320k'] : ['-c:a', 'alac', '-sample_fmt', 's32p'];

  // Use constant gain and a 4× oversampled lookahead limiter. Measure the decoded
  // bitstream on each pass, since even a compliant PCM mix can overshoot after AAC.
  for (let pass = 1; pass <= 5; pass++) {
    onProgress?.(`Mastering ${audioCodec.toUpperCase()} · pass ${pass}`);
    const limit = 10 ** (ceiling / 20);
    const filter = mix + `volume=${db}dB,aresample=192000,alimiter=limit=${limit}:level=0:latency=1,` +
      `aresample=${RATE},apad=whole_len=${samples},atrim=end_sample=${samples}[master]`;
    ffmpeg([...inputs, '-filter_complex', filter, '-map', '[master]', ...codec, '-movie_timescale', String(RATE), track],
      'Audio mastering');
    const { lufs, truePeak } = measureLoudness(track, { repeat });
    if (Math.abs(lufs + 14) <= 0.25 && truePeak <= -1) return { track, lufs, truePeak };
    if (!Number.isFinite(lufs) || pass === 5) {
      throw new Error(`Mix missed -14 LUFS / ≤ -1 dBTP (${lufs} LUFS, ${truePeak} dBTP). Check for silence or isolated transients.`);
    }
    db += -14 - lufs;
    if (truePeak > -1) ceiling -= truePeak + 1.25;
  }
}

export function validateMix({ bgm, sfx, audioCodec = 'alac', gain = sfx ? 0.55 : 1 }) {
  if (!['alac', 'aac'].includes(audioCodec)) throw new Error('--audio-codec must be alac or aac.');
  if (!Number.isFinite(gain) || gain < 0) throw new Error('--gain must be a nonnegative number.');
  return { bgm: requireFile(bgm, '--bgm'), sfx: sfx && requireFile(sfx, '--sfx'), audioCodec, gain };
}

export async function muxProject({ video, outDir, outFile, onProgress, ...options } = {}) {
  video = requireFile(video, '--video');
  const mix = validateMix(options);
  const source = probe(video).streams.find(s => s.codec_type === 'video');
  if (!source || !(Number(source.duration) > 0)) throw new Error('Expected a video stream with a known duration.');
  const target = resolve(outFile || join(outDir || dirname(video), basename(video, extname(video)) + '-mux.mp4'));
  if ([video, mix.bgm, mix.sfx].includes(target)) throw new Error('Use a separate output path for the muxed video.');
  return produceMp4(target, (file, temp) => {
    const seconds = Number(source.duration);
    const { track, lufs, truePeak } = masterTrack({ ...mix, seconds, temp, onProgress });
    onProgress?.('Copying the original video stream');
    // MP4 defaults can silently rescale time bases below 10 kHz. All files
    // given to the concat demuxer must use exactly the same packet clock.
    const [numerator, denominator] = source.time_base.split('/');
    const clock = numerator === '1' ? ['-video_track_timescale', denominator] : [];
    ffmpeg(['-i', video, '-i', track, '-map', '0:v:0', '-map', '1:a:0', '-map_metadata', '0',
      '-c', 'copy', ...clock, '-movie_timescale', String(RATE), '-movflags', '+faststart', file], 'Mux');
    const streams = probe(file).streams;
    const picture = streams.find(s => s.codec_type === 'video');
    const sound = streams.find(s => s.codec_type === 'audio');
    if (picture?.nb_frames !== source.nb_frames || picture?.extradata_hash !== source.extradata_hash ||
        (clock.length && picture.time_base !== source.time_base) ||
        !sound || Math.abs(Number(sound.duration) - seconds) > 0.001) {
      throw new Error('Mux verification failed. Frame count, codec headers or audio duration changed.');
    }
    return { mode: 'mux', duration: seconds, audioCodec: mix.audioCodec, lufs, truePeak };
  });
}
