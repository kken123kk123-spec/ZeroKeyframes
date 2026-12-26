#!/usr/bin/env node
/**
 * Repository integrity checker for ZeroKeyframes.
 * Verifies all Skill references, 8 style specs, 8 runnable templates, and README demo assets exist.
 */

import { existsSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { lintScene } from '../engine/qa.mjs';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));

const STYLES = [
  '01-apple-morph',
  '02-street-kinetic',
  '03-dark-keynote',
  '04-editorial-explainer',
  '05-product-hero',
  '06-data-story',
  '07-handcrafted-zine',
  '08-reel-bento',
];

const errors = [];

const requiredFiles = [
  'README.md',
  'README.zh-CN.md',
  'LICENSE',
  'package.json',
  'ARCHITECTURE.md',
  'skills/zero-keyframes/SKILL.md',
  'skills/zero-keyframes/references/style-router.md',
  'skills/zero-keyframes/references/safe-zones.md',
  'skills/zero-keyframes/references/anti-slop.md',
  'skills/zero-keyframes/references/audio-sync.md',
  'engine/README.md',
  'engine/cli.mjs',
  'engine/doctor.mjs',
  'engine/stage.mjs',
  'engine/segments.mjs',
  'engine/media.mjs',
  'engine/audio.mjs',
  'engine/audio.py',
  'engine/loudness.mjs',
  'engine/qa-motion.mjs',
  'engine/qa-media.mjs',
  'engine/qa-scene.mjs',
  'engine/cdp.mjs',
  'engine/render.mjs',
  'engine/qa.mjs',
  'engine/core/index.js',
];

for (const rel of requiredFiles) {
  if (!existsSync(join(ROOT, rel))) {
    errors.push(`Missing required file: ${rel}`);
  }
}

const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
for (const field of ['dependencies', 'optionalDependencies', 'peerDependencies']) {
  if (Object.keys(pkg[field] || {}).length) errors.push(`Keep the engine free of npm runtime packages (${field}).`);
}
for (const command of ['doctor', 'init', 'list-styles', 'stills', 'preview', 'master', 'patch', 'audio', 'mux', 'qa']) {
  if (!pkg.scripts?.[command]) errors.push(`Missing CLI script: ${command}`);
}

for (const id of STYLES) {
  for (const rel of [
    `skills/zero-keyframes/references/styles/${id}.md`,
    `templates/${id}/index.html`,
    `templates/${id}/config.js`,
    `assets/demos/${id}.webp`,
  ]) {
    const abs = join(ROOT, rel);
    if (!existsSync(abs)) {
      errors.push(`Missing style asset: ${rel}`);
    } else if (rel.endsWith('index.html')) {
      for (const issue of lintScene(abs)) errors.push(`${id} determinism lint: ${issue}`);
    } else if (rel.endsWith('.webp')) {
      const sz = statSync(abs).size;
      if (sz < 10_000) errors.push(`Demo WebP too small (${sz}B): ${rel}`);
      if (sz > 2_500_000) errors.push(`Demo WebP too heavy for GitHub README (${(sz / 1e6).toFixed(2)}MB): ${rel}`);
    }
  }
}

// Verify relative markdown links in SKILL.md
const skillMd = readFileSync(join(ROOT, 'skills/zero-keyframes/SKILL.md'), 'utf8');
for (const m of skillMd.matchAll(/`((?:references\/|engine\/)[a-zA-Z0-9_./-]+\.(?:md|js|mjs))`/g)) {
  const ref = m[1];
  const target = ref.startsWith('references/')
    ? join(ROOT, 'skills/zero-keyframes', ref)
    : join(ROOT, ref);
  if (!existsSync(target)) {
    errors.push(`Broken reference in SKILL.md: ${ref}`);
  }
}

if (errors.length > 0) {
  console.error('ZeroKeyframes repo integrity check FAILED:');
  for (const e of errors) console.error(' -', e);
  process.exit(1);
}

console.log(`ZeroKeyframes repo integrity check PASSED (zero npm runtime dependencies, CLI scripts, ${STYLES.length} templates linted, specs and WebP demos verified).`);
