#!/usr/bin/env node
/**
 * Builds verified contact sheets (QA) + lightweight animated WebP & poster JPG demos
 * for all 8 ZeroKeyframes templates to showcase in README.md.
 */

import { spawnSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { findFfmpegBinary } from '../engine/cdp.mjs';
import { renderProject } from '../engine/render.mjs';
import { auditStillsDirectory, auditVideoFile } from '../engine/qa.mjs';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
const DEMOS_DIR = join(ROOT, 'assets', 'demos');
const QA_DIR = join(ROOT, 'out', 'qa');
mkdirSync(DEMOS_DIR, { recursive: true });
mkdirSync(QA_DIR, { recursive: true });

const ALL_TEMPLATES = [
  '01-apple-morph',
  '02-street-kinetic',
  '03-dark-keynote',
  '04-editorial-explainer',
  '05-product-hero',
  '06-data-story',
  '07-handcrafted-zine',
  '08-reel-bento',
];
const filterArgs = process.argv.slice(2);
const TEMPLATES = filterArgs.length > 0
  ? ALL_TEMPLATES.filter((t) => filterArgs.includes(t))
  : ALL_TEMPLATES;

const ffmpeg = findFfmpegBinary();
const results = [];

for (const id of TEMPLATES) {
  const inputHtml = join(ROOT, 'templates', id, 'index.html');
  const outDir = join(QA_DIR, id);
  console.log(`\n=== [${id}] Stills + Safe-Zone QA ===`);
  const stills = await renderProject({
    inputHtml,
    mode: 'stills',
    aspect: '3:4',
    platform: 'xhs-34',
    duration: 15,
    outDir,
  });
  const qa = auditStillsDirectory(join(outDir, 'stills_clean'));
  if (!qa.ok) {
    throw new Error(`QA failed for ${id}: ${qa.errors.join('; ')}`);
  }

  // Render crisp 15fps preview clip, then convert to lightweight animated WebP + poster JPG
  const mp4Path = join(outDir, `${id}-demo.mp4`);
  await renderProject({
    inputHtml,
    mode: 'preview',
    aspect: '3:4',
    duration: 15,
    fps: 15,
    subframes: 1,
    outDir,
    outFile: mp4Path,
  });
  const vidQa = auditVideoFile(mp4Path);
  if (!vidQa.ok) {
    throw new Error(`Video QA failed for ${id}: ${vidQa.errors.join('; ')}`);
  }

  const webpOut = join(DEMOS_DIR, `${id}.webp`);
  const rWebp = spawnSync(ffmpeg, [
    '-y', '-i', mp4Path,
    '-vf', 'scale=420:-1:flags=lanczos,fps=12',
    '-vcodec', 'libwebp',
    '-loop', '0',
    '-q:v', '68',
    '-preset', 'drawing',
    '-an',
    webpOut,
  ], { encoding: 'utf8' });
  if (rWebp.status !== 0) {
    throw new Error(`WebP encode failed for ${id}: ${rWebp.stderr}`);
  }

  const posterOut = join(DEMOS_DIR, `${id}.jpg`);
  spawnSync(ffmpeg, [
    '-y', '-i', join(outDir, 'stills_clean', 'still_06.png'),
    '-vf', 'scale=480:-1',
    '-q:v', '3',
    posterOut,
  ]);

  results.push({ id, stills: stills.contactSheet, safezone: stills.safezoneSheet, webp: webpOut, warnings: qa.warnings });
}

console.log('\n=== ALL 8 TEMPLATES PASSED QA ===');
console.log(JSON.stringify(results, null, 2));
