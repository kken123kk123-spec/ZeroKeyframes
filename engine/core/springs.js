/**
 * Analytical Closed-Form Damped Harmonic Oscillator Springs.
 * Pure functions of `dt = t - t0`: deterministic at any random seek(t),
 * zero frame-to-frame accumulated state.
 */

export const SPRING_PRESETS = {
  apple:  { stiffness: 260, damping: 28, mass: 1 }, // Crisp keynote settle, minimal overshoot
  snappy: { stiffness: 420, damping: 30, mass: 1 }, // Fast UI pop
  crisp:  { stiffness: 320, damping: 34, mass: 1 }, // Near-critical, zero wobble
  gentle: { stiffness: 140, damping: 22, mass: 1 }, // Smooth camera / editorial glide
  heavy:  { stiffness: 190, damping: 26, mass: 1.4 }, // Weighty headline slam
  liquid: { stiffness: 220, damping: 20, mass: 1 }, // Subtle elastic morph
};

/**
 * Step response x(dt) from 0 to 1 for a spring starting at rest.
 */
export function spring(dt, opts = SPRING_PRESETS.apple) {
  if (dt <= 0) return 0;
  const { stiffness = 260, damping = 28, mass = 1 } =
    typeof opts === 'string' ? (SPRING_PRESETS[opts] || SPRING_PRESETS.apple) : opts;

  const w0 = Math.sqrt(stiffness / mass);
  const zeta = damping / (2 * Math.sqrt(stiffness * mass));

  if (zeta < 1 - 1e-6) {
    // Underdamped
    const wd = w0 * Math.sqrt(1 - zeta * zeta);
    const env = Math.exp(-zeta * w0 * dt);
    return 1 - env * (Math.cos(wd * dt) + (zeta * w0 / wd) * Math.sin(wd * dt));
  }
  if (Math.abs(zeta - 1) <= 1e-6) {
    // Critically damped
    const env = Math.exp(-w0 * dt);
    return 1 - env * (1 + w0 * dt);
  }
  // Overdamped
  const sq = Math.sqrt(zeta * zeta - 1);
  const r1 = -w0 * (zeta - sq);
  const r2 = -w0 * (zeta + sq);
  return 1 - (r2 * Math.exp(r1 * dt) - r1 * Math.exp(r2 * dt)) / (r2 - r1);
}

/**
 * Linear superposition of step-response springs across multiple target changes.
 * keyframes: Array<{ t: number, v: number, spring?: object|string }>
 * Initial value is keyframes[0].v for t < keyframes[1].t.
 */
export function multiSpring(t, keyframes, defaultOpts = SPRING_PRESETS.apple) {
  if (!keyframes || keyframes.length === 0) return 0;
  let value = keyframes[0].v;
  for (let i = 1; i < keyframes.length; i++) {
    const prev = keyframes[i - 1].v;
    const curr = keyframes[i];
    const delta = curr.v - prev;
    if (delta === 0) continue;
    const dt = t - curr.t;
    if (dt > 0) {
      value += delta * spring(dt, curr.spring ?? defaultOpts);
    }
  }
  return value;
}

/**
 * Asymmetric stretch helper for pill/tab indicators:
 * leading edge springs ahead, trailing edge catches up cleanly.
 */
export function liquidSpan(t, fromStart, fromEnd, toStart, toEnd, t0, {
  lead = { stiffness: 360, damping: 28, mass: 1 },
  trail = { stiffness: 200, damping: 26, mass: 1 },
} = {}) {
  const dt = t - t0;
  const movingRight = toEnd >= fromEnd;
  const pStart = spring(dt, movingRight ? trail : lead);
  const pEnd = spring(dt, movingRight ? lead : trail);
  return {
    start: fromStart + (toStart - fromStart) * pStart,
    end: fromEnd + (toEnd - fromEnd) * pEnd,
  };
}
