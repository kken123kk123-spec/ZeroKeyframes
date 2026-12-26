#!/usr/bin/env node
import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { audioProject } from './audio.mjs';
import { doctor } from './doctor.mjs';
import { muxProject } from './loudness.mjs';
import { runQA } from './qa.mjs';
import { renderProject } from './render.mjs';
import { layout, numberInRange } from './segments.mjs';

const STYLES = [
  { id: '01-apple-morph',        name: 'Apple Minimal Morph',   bestFor: 'App demos, AI tool reviews, flagship openers' },
  { id: '02-street-kinetic',     name: 'Street Poster Kinetic', bestFor: 'Creator hooks, hot takes, zero-footage intros' },
  { id: '03-dark-keynote',       name: 'Dark Tech Keynote',     bestFor: 'Tech launches, AI benchmarks, dev products' },
  { id: '04-editorial-explainer',name: 'Editorial Explainer',   bestFor: 'Knowledge explainers, tutorials, step-by-step' },
  { id: '05-product-hero',       name: 'Product Hero Gallery',  bestFor: 'E-commerce goods, physical products, food/photo' },
  { id: '06-data-story',         name: 'Animated Data Story',   bestFor: 'Top-N rankings, comparisons, annual recaps' },
  { id: '07-handcrafted-zine',   name: 'Handcrafted Zine',      bestFor: 'Vlog chapters, book notes, personal stories' },
  { id: '08-reel-bento',         name: 'Fast Bento Showreel',   bestFor: 'Portfolios, multi-feature promos, trailers' },
];

const HELP = `ZeroKeyframes · node engine/cli.mjs <command> [options]

  doctor                        Check Chromium, FFmpeg, ffprobe, Python and NumPy
  list-styles                   List all eight template IDs
  init [folder] [--style ID]    Copy a template to a new folder (default my-film)
  stills  --input film.html     Make 12 clean stills, safe guides and both sheets
  preview --input film.html     Encode a segmented preview (30 fps, 1 sample)
  master  --input film.html     Encode a master (60 fps, 2 samples, 4K at 16:9)
  patch   --input film.html --video original.mp4 --from SEC --to SEC
                                Regenerate intersecting segments, copy other packets
  audio   --events events.json  Create audio.wav and sfx-only.wav at 48 kHz
          --input film.html     Alternatively export and synthesize window.ZK.events()
  mux     --video film.mp4 --bgm track.wav [--sfx sfx-only.wav]
                                Copy video and master the mix to -14 LUFS, ≤ -1 dBTP
  qa      [--input film.html] [--video film.mp4] [--audio mix.wav] [--dir stills]
                                Combine scene, motion, stream, sound and still audits

  --aspect 3:4|9:16|1:1|16:9    Default 3:4, inferred from platform if provided
  --platform ID                 xhs-34, xhs-916, douyin, reels-916, x-square, yt-169, x-169
  --duration SEC --fps N        Override film timing (ZK.duration or 15 s)
  --jobs N --segment SEC        Parallel workers (auto) and target segment size (2 s)
  --ss N --sub N                Spatial scale 1–4 and shutter samples 1–16 (--subframes)
  --bpm N --seed N              Override the audio cue sheet tempo and seed
  --bgm FILE [--sfx FILE]       Add sound during preview or master
  --audio-codec alac|aac        Lossless ALAC for mux, AAC 320k for preview/master
  --gain N                      Music level before mastering (0.55 with effects, else 1)
  --out DIR                     Output directory, or MP4 path for video commands
  --outFile FILE                Explicit MP4 path (also --out-file)
  --report FILE                 Save the QA JSON report (exit 1 on failures)
  --quiet                       Suppress progress on stderr. Results go to stdout

See engine/README.md for the cue sheet format, patch workflow and QA coverage.`;

const scene = 'input aspect platform duration ss';
const sound = 'bgm sfx gain audio-codec';
const output = 'out outFile out-file';
const movie = `${scene} fps sub subframes jobs segment ${sound} ${output}`;
const flags = {
  doctor: '', 'list-styles': '', init: 'style template out dir',
  stills: `${scene} out fps`, preview: movie, master: movie,
  patch: `${scene} video from to jobs fps sub subframes segment ${output}`,
  mux: `video ${sound} ${output}`,
  audio: 'events input out duration bpm seed aspect platform',
  qa: `${scene} video dir audio fps width height report stem`,
};
const numeric = new Set('duration fps width height ss sub subframes jobs segment from to bpm seed gain'.split(' '));

function optionsFor(command, args) {
  const options = { quiet: { type: 'boolean' } };
  for (const key of flags[command].split(' ').filter(Boolean)) {
    options[key] = { type: key === 'stem' ? 'boolean' : 'string' };
  }
  const { values, positionals } = parseArgs({ args, options, allowPositionals: command === 'init' });
  for (const [key, value] of Object.entries(values)) {
    if (typeof value === 'string' && !value.trim()) throw new Error(`Missing value for --${key}`);
    if (numeric.has(key)) {
      if (!Number.isFinite(Number(value))) throw new Error(`--${key} must be a finite number.`);
      values[key] = Number(value);
    }
  }
  if (positionals.length > 1) throw new Error('init accepts one destination folder.');
  const { input, out, quiet, subframes, 'out-file': file, 'audio-codec': audioCodec, ...rest } = values;
  if (file && rest.outFile) throw new Error('Specify only one output file.');
  if (subframes != null && rest.sub != null) throw new Error('Use one of --sub or --subframes.');
  const isMp4 = ['master', 'preview', 'patch', 'mux'].includes(command) && /\.mp4$/i.test(out);
  if (isMp4 && (file || rest.outFile)) throw new Error('Specify only one output file.');
  if (rest.ss != null) numberInRange('ss', rest.ss, 1, 4);
  for (const key of ['width', 'height']) {
    if (rest[key] != null) numberInRange(key, rest[key], 1, 16384, true);
  }
  if (rest.aspect || rest.platform) layout(rest);
  const onProgress = quiet ? undefined : message => console.error(`[zk] ${message}`);
  return { ...rest, audioCodec, inputHtml: input, sub: rest.sub ?? subframes,
    outFile: file || rest.outFile || (isMp4 ? out : undefined),
    outDir: isMp4 ? undefined : out || positionals[0], onProgress };
}

function init({ style, template, outDir, dir }) {
  const id = style || template || STYLES[0].id;
  const selected = STYLES.find(s => s.id === id || s.id.slice(0, 2) === id.padStart(2, '0'));
  if (!selected) throw new Error(`Unknown style "${id}". Run list-styles for available IDs.`);
  const source = fileURLToPath(new URL(`../templates/${selected.id}/`, import.meta.url));
  const target = resolve(outDir || dir || 'my-film');
  if (existsSync(target)) throw new Error(`Destination already exists: ${target}. Choose a new folder.`);
  cpSync(source, target, { recursive: true, force: false, errorOnExist: true });
  const events = join(target, 'events.json');
  if (!existsSync(events)) {
    const sheet = { duration: 15, bpm: 120, sections: [
      { t: 0, style: 'ambient' }, { t: 4, style: 'pulse' }, { t: 8, style: 'drop' }, { t: 12, style: 'break' },
    ], events: [] };
    writeFileSync(events, JSON.stringify(sheet, null, 2) + '\n', { flag: 'wx' });
  }
  return { style: selected.id, input: join(target, 'index.html'), config: join(target, 'config.js'), events };
}

async function main([command, ...args]) {
  if (!command || command === 'help' || [command, ...args].some(s => ['--help', '-h'].includes(s))) {
    console.log(HELP);
    return;
  }
  if (!Object.hasOwn(flags, command)) throw new Error(`Unknown command "${command}".`);
  const opts = optionsFor(command, args);
  if (command === 'list-styles') return console.table(STYLES);
  const controller = new AbortController();
  process.once('SIGINT', () => controller.abort(new Error('Interrupted.')));
  opts.signal = controller.signal;
  let result;
  switch (command) {
    case 'doctor': result = await doctor(); break;
    case 'init': result = init(opts); break;
    case 'audio':
      if (/\.json$/i.test(opts.inputHtml) && !opts.events) {
        opts.events = opts.inputHtml;
        delete opts.inputHtml;
      }
      result = await audioProject(opts);
      break;
    case 'mux': result = await muxProject(opts); break;
    case 'qa':
      result = await runQA(opts);
      if (opts.report) {
        const path = resolve(opts.report);
        if (!/\.json$/i.test(path)) throw new Error('--report needs a .json path.');
        mkdirSync(dirname(path), { recursive: true });
        writeFileSync(path, JSON.stringify(result, null, 2) + '\n');
      }
      break;
    default: result = await renderProject({ mode: command, ...opts });
  }
  console.log(JSON.stringify(result, null, 2));
  if (result.ok === false) process.exitCode = 1;
}

main(process.argv.slice(2)).catch(error => {
  console.error(`[zk] ${error.message}\nRun zerokeyframes --help for usage or doctor to check tools.`);
  process.exitCode = 1;
});
