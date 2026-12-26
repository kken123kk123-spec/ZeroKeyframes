/**
 * Orthographic Camera Rig.
 * Computes smooth zoom / pan / subtle tilt purely from time `t`.
 * Never sets `will-change: transform` so headless Chromium keeps text razor-sharp.
 */

import { multiSpring, SPRING_PRESETS } from './springs.js';

/**
 * moves: Array<{ t: number, scale?: number, x?: number, y?: number, rotateDeg?: number, spring?: object|string }>
 */
export function evaluateCamera(t, moves, defaultSpring = SPRING_PRESETS.gentle) {
  if (!moves || moves.length === 0) {
    return { scale: 1, x: 0, y: 0, rotateDeg: 0 };
  }
  const scaleKfs = [];
  const xKfs = [];
  const yKfs = [];
  const rotKfs = [];

  let lastScale = 1;
  let lastX = 0;
  let lastY = 0;
  let lastRot = 0;

  for (const m of moves) {
    lastScale = m.scale ?? lastScale;
    lastX = m.x ?? lastX;
    lastY = m.y ?? lastY;
    lastRot = m.rotateDeg ?? lastRot;
    scaleKfs.push({ t: m.t, v: lastScale, spring: m.spring });
    xKfs.push({ t: m.t, v: lastX, spring: m.spring });
    yKfs.push({ t: m.t, v: lastY, spring: m.spring });
    rotKfs.push({ t: m.t, v: lastRot, spring: m.spring });
  }

  return {
    scale: multiSpring(t, scaleKfs, defaultSpring),
    x: multiSpring(t, xKfs, defaultSpring),
    y: multiSpring(t, yKfs, defaultSpring),
    rotateDeg: multiSpring(t, rotKfs, defaultSpring),
  };
}

export function cameraTransformCSS({ scale = 1, x = 0, y = 0, rotateDeg = 0 }) {
  const parts = [`translate3d(${(-x).toFixed(3)}px, ${(-y).toFixed(3)}px, 0)`, `scale(${scale.toFixed(5)})`];
  if (Math.abs(rotateDeg) > 1e-4) {
    parts.push(`rotate(${rotateDeg.toFixed(4)}deg)`);
  }
  return parts.join(' ');
}
