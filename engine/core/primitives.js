/**
 * ZeroKeyframes Visual Motion Primitives
 * Reusable, deterministic helpers that prevent non-Opus models from producing generic slideshows.
 */

import { clamp, lerp } from './clock.js';
import { multiSpring, spring, SPRING_PRESETS } from './springs.js';

/** Masked typography rise out of an invisible clip boundary. */
export function maskedRiseStyle(progress, distancePx = 90) {
  const p = clamp(progress, 0, 1.15);
  const y = (1 - p) * distancePx;
  const bottomClip = clamp((1 - p) * 100, 0, 100);
  return {
    transform: `translate3d(0, ${y.toFixed(2)}px, 0)`,
    clipPath: `inset(0% 0% ${bottomClip.toFixed(2)}% 0%)`,
    opacity: p <= 0.001 ? 0 : 1,
  };
}

/** Editorial street-poster print misregistration (impact frames only). */
export function printOffsetShadow(intensity, colorA = '#FF2BD6', colorB = '#C8FF2E', px = 4) {
  const a = clamp(intensity, 0, 1);
  if (a <= 0.01) return 'none';
  const d = (px * a).toFixed(2);
  return `${d}px 0 0 ${colorA}, -${d}px 0 0 ${colorB}`;
}

/** Single-shape continuous morph geometry helper. */
export function morphRect(t, states, defaultSpring = SPRING_PRESETS.apple) {
  const keys = ['x', 'y', 'w', 'h', 'r'];
  const out = {};
  for (const k of keys) {
    const kfs = states.map((s) => ({ t: s.t, v: s[k], spring: s.spring }));
    out[k] = multiSpring(t, kfs, defaultSpring);
  }
  return out;
}

/** Smooth macOS cursor path with click scale dip. */
export function evaluateCursor(t, waypoints, clickTimes = [], moveSpring = SPRING_PRESETS.apple) {
  const x = multiSpring(t, waypoints.map((w) => ({ t: w.t, v: w.x, spring: w.spring })), moveSpring);
  const y = multiSpring(t, waypoints.map((w) => ({ t: w.t, v: w.y, spring: w.spring })), moveSpring);
  let press = 0;
  for (const ct of clickTimes) {
    const dt = t - ct;
    if (dt >= 0 && dt < 0.22) {
      const down = spring(dt, { stiffness: 900, damping: 42, mass: 1 });
      const up = dt > 0.08 ? spring(dt - 0.08, { stiffness: 700, damping: 36, mass: 1 }) : 0;
      press = Math.max(press, clamp(down - up, 0, 1));
    }
  }
  return { x, y, scale: lerp(1, 0.84, press), pressing: press > 0.25 };
}

/**
 * Generates an inline SVG filter definition for chromatic liquid-glass refraction
 * using a smooth rounded-rect edge bevel displacement map (works reliably in Chromium
 * when applied to a cloned backdrop layer, avoiding the `backdrop-filter: url()` bug).
 */
export function createLiquidGlassFilterMarkup(id = 'zk-glass-refract', {
  width = 480,
  height = 300,
  radius = 36,
  scale = 18,
  chromaOffset = 2.4,
} = {}) {
  const mapSvg = `<svg xmlns='http://www.w3.org/2000/svg' width='${width}' height='${height}' viewBox='0 0 ${width} ${height}'>
    <defs>
      <linearGradient id='gx' x1='0' y1='0' x2='1' y2='0'>
        <stop offset='0%' stop-color='rgb(255,128,128)'/>
        <stop offset='14%' stop-color='rgb(128,128,128)'/>
        <stop offset='86%' stop-color='rgb(128,128,128)'/>
        <stop offset='100%' stop-color='rgb(0,128,128)'/>
      </linearGradient>
      <linearGradient id='gy' x1='0' y1='0' x2='0' y2='1'>
        <stop offset='0%' stop-color='rgb(128,255,128)'/>
        <stop offset='18%' stop-color='rgb(128,128,128)'/>
        <stop offset='82%' stop-color='rgb(128,128,128)'/>
        <stop offset='100%' stop-color='rgb(128,0,128)'/>
      </linearGradient>
    </defs>
    <rect width='${width}' height='${height}' rx='${radius}' fill='rgb(128,128,128)'/>
    <rect width='${width}' height='${height}' rx='${radius}' fill='url(#gx)' style='mix-blend-mode:screen' opacity='0.5'/>
    <rect width='${width}' height='${height}' rx='${radius}' fill='url(#gy)' style='mix-blend-mode:overlay' opacity='0.5'/>
  </svg>`;
  const dataUri = `data:image/svg+xml;utf8,${encodeURIComponent(mapSvg)}`;

  return `<filter id="${id}" x="-10%" y="-10%" width="120%" height="120%" color-interpolation-filters="sRGB">
    <feImage href="${dataUri}" result="dispMap" preserveAspectRatio="none"/>
    <feDisplacementMap in="SourceGraphic" in2="dispMap" scale="${(scale + chromaOffset).toFixed(2)}" xChannelSelector="R" yChannelSelector="G" result="rDisp"/>
    <feDisplacementMap in="SourceGraphic" in2="dispMap" scale="${scale.toFixed(2)}" xChannelSelector="R" yChannelSelector="G" result="gDisp"/>
    <feDisplacementMap in="SourceGraphic" in2="dispMap" scale="${(scale - chromaOffset).toFixed(2)}" xChannelSelector="R" yChannelSelector="G" result="bDisp"/>
    <feColorMatrix in="rDisp" type="matrix" values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" result="rOnly"/>
    <feColorMatrix in="gDisp" type="matrix" values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0" result="gOnly"/>
    <feColorMatrix in="bDisp" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0" result="bOnly"/>
    <feBlend in="rOnly" in2="gOnly" mode="screen" result="rg"/>
    <feBlend in="rg" in2="bOnly" mode="screen"/>
  </filter>`;
}

/** Typed text substring progress (pure function of time). */
export function typeText(text, t, startSec, endSec) {
  if (t <= startSec) return '';
  if (t >= endSec) return text;
  const p = clamp((t - startSec) / (endSec - startSec), 0, 1);
  return text.slice(0, Math.floor(p * text.length));
}
