/**
 * Cross-platform Latin + CJK Font Loader for Headless Chromium.
 * Solves the macOS headless Chromium bug where `-apple-system` falls back to serif
 * by explicitly loading local system font files served via `/__fonts__/` when available.
 */

export const FONT_STACKS = {
  display: '"ZK-SFDisplay", "PingFang SC", "Hiragino Sans GB", "Noto Sans SC", "Inter", sans-serif',
  ui: '"ZK-SFDisplay", "PingFang SC", "Hiragino Sans GB", "Noto Sans SC", "Inter", sans-serif',
  mono: '"ZK-SFMono", "JetBrains Mono", "SF Mono", "Menlo", monospace',
};

export function injectZeroKeyframesFonts() {
  if (typeof document === 'undefined') return;
  if (document.getElementById('zk-font-faces')) return;

  const style = document.createElement('style');
  style.id = 'zk-font-faces';
  style.textContent = `
    @font-face {
      font-family: "ZK-SFDisplay";
      src: url("/__fonts__/SFNS.ttf") format("truetype"), local("SF Pro Display"), local("Inter");
      font-weight: 100 900;
      font-style: normal;
      font-display: block;
    }
    @font-face {
      font-family: "ZK-SFMono";
      src: url("/__fonts__/SFNSMono.ttf") format("truetype"), local("SF Mono"), local("JetBrains Mono");
      font-weight: 100 900;
      font-style: normal;
      font-display: block;
    }
  `;
  document.head.appendChild(style);
}

export async function ensureFontsReady(timeoutMs = 3000) {
  injectZeroKeyframesFonts();
  if (typeof document === 'undefined' || !document.fonts) return;
  await Promise.race([
    document.fonts.ready,
    new Promise((resolve) => setTimeout(resolve, timeoutMs)),
  ]);
}
