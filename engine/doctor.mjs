import { findChromiumBinary, findFfmpegBinary, findFfprobeBinary, findPythonBinary, launchChromium } from './cdp.mjs';
import { run } from './media.mjs';

export async function doctor() {
  const errors = [];
  const binaries = {
    chromium: findChromiumBinary(), ffmpeg: findFfmpegBinary(), ffprobe: findFfprobeBinary(), python: findPythonBinary(),
  };
  const versions = { node: process.version };
  if (Number(process.versions.node.split('.')[0]) < 22) errors.push('Install Node.js 22 or later.');
  async function check(tool, hint, action) {
    try {
      if (!binaries[tool]) throw new Error(`${tool} executable not found`);
      versions[tool] = await action(binaries[tool]);
    } catch (e) {
      errors.push(`${e.message}. ${hint}`);
    }
  }
  await check('chromium', 'Install Chrome or set ZEROKEYFRAMES_CHROME.', async () => {
    const browser = await launchChromium({ width: 256, height: 256 });
    try {
      await browser.capture();
      return await browser.evaluate('navigator.userAgent');
    } finally {
      await browser.close();
    }
  });
  await check('ffmpeg', 'Install a full FFmpeg build or set FFMPEG_PATH.', path => {
    for (const [flag, needs] of [
      ['-encoders', ['libx264', 'aac', 'alac', 'png']],
      ['-filters', ['tmix', 'scale', 'select', 'tile', 'setparams', 'amix', 'alimiter', 'loudnorm', 'ebur128']],
    ]) {
      const listing = run(path, ['-hide_banner', flag], 'FFmpeg').stdout.split(/\s+/);
      const missing = needs.filter(name => !listing.includes(name));
      if (missing.length) throw new Error('FFmpeg lacks ' + missing.join(', '));
    }
    return run(path, ['-version'], 'FFmpeg').stdout.split('\n')[0];
  });
  await check('ffprobe', 'Install ffprobe or set FFPROBE_PATH.', path =>
    run(path, ['-version'], 'ffprobe').stdout.split('\n')[0]);
  const renderReady = !errors.length;
  await check('python', 'For procedural audio install Python 3.9+ with NumPy ≥1.20 or set PYTHON_PATH.', path =>
    run(path, ['-c', [
      'import sys, numpy',
      'if sys.version_info < (3, 9) or numpy.lib.NumpyVersion(numpy.__version__) < "1.20.0": raise SystemExit("Update Python or NumPy")',
      'print(sys.version.split()[0], "NumPy", numpy.__version__)',
    ].join('\n')], 'Python audio check').stdout.trim());
  return { ok: !errors.length, renderReady, binaries, versions, errors };
}
