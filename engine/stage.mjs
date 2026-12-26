/** Shared render/QA stage. Serve ES modules from loopback, including projects
 * copied outside the repository whose templates import /engine/core/index.js. */
import { once } from 'node:events';
import { createReadStream, realpathSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { basename, dirname, extname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launchChromium } from './cdp.mjs';
import { ASPECT_PRESETS } from './core/safezone.js';

const CORE = fileURLToPath(new URL('./core/', import.meta.url));
const MIME = {
  '.html': 'text/html; charset=utf-8', '.htm': 'text/html; charset=utf-8',
  '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.wasm': 'application/wasm', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp',
  '.gif': 'image/gif', '.avif': 'image/avif', '.mp4': 'video/mp4', '.webm': 'video/webm',
  '.wav': 'audio/wav', '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4',
  '.ttf': 'font/ttf', '.ttc': 'font/collection', '.otf': 'font/otf',
  '.woff': 'font/woff', '.woff2': 'font/woff2',
};
const SYSTEM_FONTS = new Set(['SFNS.ttf', 'SFNSMono.ttf', 'PingFang.ttc']);

function asset(project, name) {
  if (name.startsWith('__fonts__/')) {
    const font = name.slice('__fonts__/'.length);
    return SYSTEM_FONTS.has(font) ? join('/System/Library/Fonts', font) : null;
  }
  const shared = name.startsWith('engine/core/');
  const base = shared ? CORE : project;
  const file = realpathSync(resolve(base, shared ? name.slice('engine/core/'.length) : name));
  const rel = relative(base, file);
  if (rel === '..' || rel.startsWith('..' + sep) || isAbsolute(rel)) return null;
  return file;
}

async function serve(project) {
  const server = createServer((req, res) => {
    const reject = status => { res.writeHead(status); res.end(); };
    if (req.headers.host !== '127.0.0.1:' + server.address().port) return reject(403);
    if (req.method !== 'GET' && req.method !== 'HEAD') return reject(405);
    try {
      const name = decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '');
      const file = asset(project, name || 'index.html');
      if (!file) return reject(404);
      const stat = statSync(file);
      if (!stat.isFile()) return reject(404);

      // Chromium seeks embedded media with byte ranges. Stream the requested
      // slice instead of buffering a potentially multi-GB source in Node.
      const range = req.headers.range?.match(/^bytes=(\d+)-(\d*)$/);
      const start = range ? Number(range[1]) : 0;
      const end = Math.min(stat.size - 1, range?.[2] ? Number(range[2]) : Infinity);
      if (range && start > end) {
        res.setHeader('Content-Range', `bytes */${stat.size}`);
        return reject(416);
      }
      if (range) res.setHeader('Content-Range', `bytes ${start}-${end}/${stat.size}`);
      res.writeHead(range ? 206 : 200, {
        'Content-Type': MIME[extname(file).toLowerCase()] || 'application/octet-stream',
        'Content-Length': end - start + 1, 'Accept-Ranges': 'bytes', 'Cache-Control': 'no-store',
      });
      if (!stat.size || req.method === 'HEAD') return res.end();
      const stream = createReadStream(file, { start, end });
      stream.on('error', () => res.destroy());
      res.on('close', () => stream.destroy());
      stream.pipe(res);
    } catch (error) {
      reject(error instanceof URIError ? 400 : 404);
    }
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  return server;
}

export async function openStage({
  inputHtml, aspect = '3:4', platform = ASPECT_PRESETS[aspect]?.defaultPlatform,
  width = ASPECT_PRESETS[aspect]?.preview[0], height = ASPECT_PRESETS[aspect]?.preview[1],
  ss = 1, safezone = false,
} = {}) {
  if (!inputHtml || !statSync(inputHtml, { throwIfNoEntry: false })?.isFile()) {
    throw new Error(`Input HTML not found: ${inputHtml}`);
  }
  const html = realpathSync(inputHtml);
  const server = await serve(dirname(html));
  let browser;
  async function close() {
    server.close();
    server.closeAllConnections();
    await browser?.close();
  }
  try {
    const query = new URLSearchParams({ render: '1', aspect, ss: String(ss) });
    if (platform) query.set('platform', platform);
    if (safezone) query.set('safezone', '1');
    const url = `http://127.0.0.1:${server.address().port}/${encodeURIComponent(basename(html))}?${query}`;
    browser = await launchChromium({ width, height, ss });
    await browser.navigate(url);
    return { ...browser, close };
  } catch (error) {
    await close();
    throw error;
  }
}
