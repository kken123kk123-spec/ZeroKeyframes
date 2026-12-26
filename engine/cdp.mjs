/** Native Chromium DevTools transport and executable discovery. No npm dependencies. */
import { spawn } from 'node:child_process';
import { accessSync, constants, mkdtempSync, readdirSync, rmSync, statSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { delimiter, dirname, join, resolve } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';

const windows = process.platform === 'win32';
const exe = name => windows && !name.endsWith('.exe') ? name + '.exe' : name;
const byRevision = (a, b) => b.localeCompare(a, 'en', { numeric: true });

function executable(paths) {
  for (const path of paths) {
    if (!path) continue;
    try {
      if (!statSync(path).isFile()) continue;
      accessSync(path, constants.X_OK);
      return resolve(path);
    } catch { /* unavailable or inaccessible */ }
  }
  return null;
}

function onPath(...names) {
  const folders = (process.env.PATH || '').split(delimiter).filter(Boolean);
  return executable(folders.flatMap(dir => names.map(name => join(dir.replace(/^"|"$/g, ''), exe(name)))));
}

// An explicit override must never silently run a different browser or encoder.
function override(value) {
  return executable([value]) || (!/[\\/]/.test(value) ? onPath(value) : null);
}

function directories(root) {
  try {
    return readdirSync(root, { withFileTypes: true })
      .filter(entry => entry.isDirectory()).map(entry => entry.name).sort(byRevision);
  } catch { return []; }
}

function playwrightBrowser() {
  const env = process.env;
  const cache = env.PLAYWRIGHT_BROWSERS_PATH || (
    windows ? join(env.LOCALAPPDATA || join(homedir(), 'AppData', 'Local'), 'ms-playwright')
    : process.platform === 'darwin' ? join(homedir(), 'Library', 'Caches', 'ms-playwright')
    : join(env.XDG_CACHE_HOME || join(homedir(), '.cache'), 'ms-playwright')
  );
  const revisions = directories(cache).filter(name => /^chromium(_headless_shell)?-\d+$/.test(name))
    .sort((a, b) => Number(b.split('-')[1]) - Number(a.split('-')[1]) || Number(b.includes('shell')) - Number(a.includes('shell')));
  for (const rev of revisions) {
    const folder = join(cache, rev);
    for (const sub of directories(folder)) {
      const root = join(folder, sub);
      const found = executable([
        join(root, exe('chrome-headless-shell')), join(root, exe('headless_shell')), join(root, exe('chrome')),
        ...['Google Chrome for Testing', 'Chromium'].map(app => join(root, app + '.app', 'Contents', 'MacOS', app)),
      ]);
      if (found) return found;
    }
  }
  return null;
}

export function findChromiumBinary() {
  const env = process.env;
  const bin = env.ZEROKEYFRAMES_CHROME || env.CHROMIUM_PATH || env.CHROME_PATH || env.CHROME_BIN;
  if (bin) return override(bin);
  const applications = windows
    ? [env.LOCALAPPDATA, env.ProgramFiles, env['ProgramFiles(x86)'], env.ProgramW6432].filter(Boolean)
      .flatMap(root => ['Google/Chrome/Application/chrome.exe', 'Chromium/Application/chrome.exe',
        'Microsoft/Edge/Application/msedge.exe', 'BraveSoftware/Brave-Browser/Application/brave.exe']
        .map(app => join(root, app)))
    : ['/Applications', join(homedir(), 'Applications')].flatMap(root =>
      ['Google Chrome', 'Chromium', 'Brave Browser', 'Microsoft Edge'].map(app => join(root, app + '.app', 'Contents', 'MacOS', app)));
  return playwrightBrowser() || onPath('chrome-headless-shell', 'chromium', 'google-chrome', 'google-chrome-stable',
    'chromium-browser', 'chrome', 'msedge', 'brave-browser') || executable(applications)
    || executable(['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/snap/bin/chromium']);
}

function localTool(...names) {
  const env = process.env;
  const folders = [join(homedir(), '.local', 'bin'), ...(windows
    ? [join(env.ProgramFiles || 'C:/Program Files', 'ffmpeg', 'bin'), 'C:/ffmpeg/bin',
      join(homedir(), 'scoop', 'shims'), join(env.ProgramData || 'C:/ProgramData', 'chocolatey', 'bin'),
      join(env.LOCALAPPDATA || join(homedir(), 'AppData', 'Local'), 'Microsoft', 'WinGet', 'Links')]
    : ['/opt/homebrew/bin', '/usr/local/bin', '/usr/bin', '/opt/local/bin', '/bin'])];
  return onPath(...names) || executable(folders.flatMap(dir => names.map(name => join(dir, exe(name)))));
}

export function findFfmpegBinary() {
  const bin = process.env.FFMPEG_PATH || process.env.FFMPEG;
  // Playwright's video recorder is a stripped-down build without the required filters.
  return bin ? override(bin) : localTool('ffmpeg');
}

export function findFfprobeBinary() {
  const bin = process.env.FFPROBE_PATH || process.env.FFPROBE;
  if (bin) return override(bin);
  const ffmpeg = findFfmpegBinary();
  return (ffmpeg && executable([join(dirname(ffmpeg), exe('ffprobe'))])) || localTool('ffprobe');
}

export function findPythonBinary() {
  const bin = process.env.PYTHON_PATH || process.env.PYTHON;
  if (bin) return override(bin);
  return windows ? localTool('python', 'py', 'python3') : localTool('python3', 'python');
}

const exceptionMessage = details => details.exception?.description || details.text;

/** CDP packets end with a NUL. Keep chunks until a complete message arrives to
 * avoid repeatedly copying multi-megabyte screenshots during pipe reads. */
function connect(proc) {
  const [, , stderr, input, output] = proc.stdio;
  const pending = new Map();
  let nextId = 0, stopped, pageError, diagnostic = '', parts = [];

  function fail(error) {
    stopped ??= error;
    for (const request of pending.values()) {
      clearTimeout(request.timer);
      request.reject(stopped);
    }
    pending.clear();
  }
  stderr.on('data', data => { diagnostic = (diagnostic + data).slice(-2000); });
  proc.on('error', fail);
  proc.on('exit', (code, signal) => fail(new Error(`Chromium exited (${code ?? signal}). ${diagnostic.trim()}`)));
  input.on('error', fail);
  output.on('error', fail);
  output.on('end', () => fail(new Error(`Chromium closed its debugging pipe. ${diagnostic.trim()}`)));
  output.on('data', chunk => {
    let start = 0;
    for (let end = chunk.indexOf(0); end >= 0; end = chunk.indexOf(0, start)) {
      parts.push(chunk.subarray(start, end));
      start = end + 1;
      let msg;
      try { msg = JSON.parse(Buffer.concat(parts).toString()); }
      catch (cause) { return fail(new Error('Invalid Chromium CDP response', { cause })); }
      parts = [];
      if (msg.method === 'Inspector.targetCrashed') return fail(new Error('Chromium renderer crashed'));
      if (msg.method === 'Runtime.exceptionThrown') pageError ??= new Error(exceptionMessage(msg.params.exceptionDetails));
      const request = pending.get(msg.id);
      if (!request) continue;
      clearTimeout(request.timer);
      pending.delete(msg.id);
      if (msg.error) request.reject(new Error(`${request.method}: ${msg.error.message}`));
      else request.resolve(msg.result);
    }
    if (start < chunk.length) parts.push(chunk.subarray(start));
  });

  function send(method, params = {}, sessionId, timeout = 30000) {
    return new Promise((resolve, reject) => {
      if (stopped) return reject(stopped);
      const id = ++nextId;
      const timer = setTimeout(() => {
        pending.delete(id);
        reject(new Error(`Chromium timed out after ${timeout}ms on ${method}`));
      }, timeout);
      pending.set(id, { resolve, reject, timer, method });
      input.write(JSON.stringify({ id, method, params, sessionId }) + '\0');
    });
  }
  return {
    send,
    clearError() { pageError = null; },
    checkError() { if (pageError) throw pageError; },
  };
}

export async function launchChromium({ width = 1080, height = 1440, ss = 1, singleProcess = false } = {}) {
  const bin = findChromiumBinary();
  if (!bin) throw new Error('Chrome/Chromium missing. Install Chrome or set ZEROKEYFRAMES_CHROME to its executable.');
  if (![width, height].every(n => Number.isInteger(n) && n > 0) || !Number.isFinite(ss) || ss <= 0) {
    throw new Error('Expected positive integer viewport dimensions and a positive supersampling factor.');
  }

  const profile = mkdtempSync(join(tmpdir(), 'zk-chrome-'));
  const args = [
    '--headless=new', '--remote-debugging-pipe', `--user-data-dir=${profile}`, `--window-size=${width},${height}`,
    '--hide-scrollbars', '--mute-audio', '--no-first-run', '--no-default-browser-check',
    '--disable-background-networking', '--disable-background-timer-throttling', '--disable-renderer-backgrounding',
    '--disable-backgrounding-occluded-windows', '--disable-lcd-text', '--font-render-hinting=none',
    // Repainting partial tiles can change gradient/shadow rounding after a seek.
    // Keep one software backend for both fresh and warm workers, including WebGL.
    '--force-color-profile=srgb', '--disable-partial-raster', '--disable-gpu-compositing',
    '--disable-accelerated-2d-canvas', '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
  ];
  if (singleProcess) args.push('--single-process', '--no-zygote');
  if (process.env.ZEROKEYFRAMES_NO_SANDBOX === '1' || (process.platform === 'linux' && process.getuid?.() === 0)) {
    args.push('--no-sandbox');
  }

  let proc, cdp, closed, closing;
  async function shutdown() {
    try {
      if (!proc?.pid) return;
      cdp?.send('Browser.close', {}, undefined, 2000).catch(() => {});
      const kill = setTimeout(() => proc.kill('SIGKILL'), 2500);
      await closed;
      clearTimeout(kill);
    } finally {
      rmSync(profile, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 });
    }
  }
  const close = () => closing ??= shutdown();

  try {
    proc = spawn(bin, args, { stdio: ['ignore', 'ignore', 'pipe', 'pipe', 'pipe'], windowsHide: true });
    closed = new Promise(resolve => proc.once('close', resolve));
    cdp = connect(proc);
    const { targetId } = await cdp.send('Target.createTarget', { url: 'about:blank' });
    const { sessionId } = await cdp.send('Target.attachToTarget', { targetId, flatten: true });
    const send = (method, params) => cdp.send(method, params, sessionId);
    await send('Page.enable');
    await send('Runtime.enable');
    await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: ss, mobile: false });

    async function evaluate(expression) {
      const res = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
      if (res.exceptionDetails) throw new Error(exceptionMessage(res.exceptionDetails));
      cdp.checkError();
      return res.result.value;
    }

    async function navigate(url) {
      cdp.clearError();
      const { errorText } = await send('Page.navigate', { url });
      if (errorText) throw new Error(`Could not load ${url}: ${errorText}`);
      const deadline = Date.now() + 15000;
      while (Date.now() < deadline) {
        try {
          // A previous document can still be active when Page.navigate returns.
          const ready = await evaluate(`(async () => {
            if (location.href !== ${JSON.stringify(new URL(url).href)} || document.readyState !== 'complete') return false;
            await window.ready;
            await document.fonts.ready;
            return typeof window.seek === 'function';
          })()`);
          if (ready) return;
        } catch (error) {
          if (!/execution context was destroyed|cannot find context/i.test(error.message)) throw error;
        }
        await sleep(25);
      }
      throw new Error(`Timed out waiting for window.seek(t) in ${url}. Check script imports and window.ready.`);
    }

    async function seek(t) {
      if (!Number.isFinite(t)) throw new Error('Seek time must be finite.');
      await evaluate(`(async () => {
        await window.seek(${t});
        if (document.fonts.status === 'loading') await document.fonts.ready;
        if (Array.isArray(window.__errors) && window.__errors.length) throw new Error(window.__errors.join('\\n'));
      })()`);
    }

    async function capture({ scale = 1, format = 'png', quality = 95 } = {}) {
      if (!Number.isFinite(scale) || scale <= 0) throw new Error('Capture scale must be positive.');
      const params = { format, fromSurface: true, optimizeForSpeed: true };
      if (format !== 'png') params.quality = quality;
      if (scale !== 1) params.clip = { x: 0, y: 0, width, height, scale };
      const { data } = await send('Page.captureScreenshot', params);
      cdp.checkError();
      return Buffer.from(data, 'base64');
    }
    const screenshot = (format, quality) => capture({ format, quality });
    async function seekAndCapture(t, format, quality) {
      await seek(t);
      return screenshot(format, quality);
    }
    return { navigate, evaluate, seek, capture, screenshot, seekAndCapture, close };
  } catch (error) {
    await close();
    throw error;
  }
}
