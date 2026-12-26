/**
 * Platform Aspect Ratios & UI Safe Zones.
 * Append `?safezone=1&platform=xhs-34` to any ZeroKeyframes scene URL to inspect UI occlusion.
 */

export const ASPECT_PRESETS = {
  '3:4':  { preview: [1080, 1440], master: [2160, 2880], defaultPlatform: 'xhs-34' },
  '9:16': { preview: [1080, 1920], master: [2160, 3840], defaultPlatform: 'xhs-916' },
  '1:1':  { preview: [1080, 1080], master: [1440, 1440], defaultPlatform: 'x-square' },
  '16:9': { preview: [1920, 1080], master: [3840, 2160], defaultPlatform: 'youtube' },
};

/** Margins expressed as fractions of canvas width/height kept clear of essential copy. */
export const SAFE_ZONES = {
  'xhs-34':   { label: 'Xiaohongshu 3:4',    top: 0.10, bottom: 0.18, left: 0.06, right: 0.14 },
  'xhs-916':  { label: 'Xiaohongshu 9:16',   top: 0.12, bottom: 0.22, left: 0.06, right: 0.16 },
  'douyin':   { label: 'Douyin / TikTok',    top: 0.12, bottom: 0.22, left: 0.06, right: 0.16 },
  'reels':    { label: 'Instagram Reels',    top: 0.14, bottom: 0.20, left: 0.06, right: 0.14 },
  'x-square': { label: 'X / LinkedIn 1:1',   top: 0.06, bottom: 0.10, left: 0.06, right: 0.06 },
  'youtube':  { label: 'YouTube / Bilibili', top: 0.06, bottom: 0.12, left: 0.06, right: 0.06 },
};

// Long-form IDs used in render jobs. Keep the original names for existing scenes.
SAFE_ZONES['reels-916'] = SAFE_ZONES.reels;
SAFE_ZONES['yt-169'] = SAFE_ZONES.youtube;
SAFE_ZONES['x-169'] = { ...SAFE_ZONES['x-square'], label: 'X 16:9' };

export function getSafeZone(platform = 'xhs-34') {
  return SAFE_ZONES[platform] || SAFE_ZONES['xhs-34'];
}

export function mountSafeZoneOverlay(platformOverride) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const params = new URLSearchParams(window.location.search);
  if (params.get('safezone') !== '1') return;

  const platform = platformOverride || params.get('platform') || 'xhs-34';
  const z = getSafeZone(platform);

  const existing = document.getElementById('zk-safezone-overlay');
  if (existing) existing.remove();

  const wrap = document.createElement('div');
  wrap.id = 'zk-safezone-overlay';
  Object.assign(wrap.style, {
    position: 'fixed',
    inset: '0',
    pointerEvents: 'none',
    zIndex: '999999',
  });

  const makeBand = (styles, text = '') => {
    const el = document.createElement('div');
    Object.assign(el.style, {
      position: 'absolute',
      background: 'rgba(255, 59, 48, 0.26)',
      color: '#fff',
      fontFamily: 'monospace',
      fontSize: '18px',
      fontWeight: '700',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      letterSpacing: '0.06em',
      ...styles,
    });
    el.textContent = text;
    return el;
  };

  wrap.appendChild(makeBand({ top: 0, left: 0, right: 0, height: `${z.top * 100}%` }, `TOP MARGIN (${Math.round(z.top * 100)}%)`));
  wrap.appendChild(makeBand({ bottom: 0, left: 0, right: 0, height: `${z.bottom * 100}%` }, `${z.label.toUpperCase()} CAPTION / NAV OCCLUSION (${Math.round(z.bottom * 100)}%)`));
  wrap.appendChild(makeBand({ top: `${z.top * 100}%`, bottom: `${z.bottom * 100}%`, left: 0, width: `${z.left * 100}%` }));
  wrap.appendChild(makeBand({ top: `${z.top * 100}%`, bottom: `${z.bottom * 100}%`, right: 0, width: `${z.right * 100}%`, writingMode: 'vertical-rl' }, `ACTION ICONS (${Math.round(z.right * 100)}%)`));

  const frame = document.createElement('div');
  Object.assign(frame.style, {
    position: 'absolute',
    top: `${z.top * 100}%`,
    bottom: `${z.bottom * 100}%`,
    left: `${z.left * 100}%`,
    right: `${z.right * 100}%`,
    border: '3px dashed rgba(52, 199, 89, 0.95)',
    boxSizing: 'border-box',
  });
  wrap.appendChild(frame);
  document.body.appendChild(wrap);
}
