/**
 * Motion is measured on every output frame, in RGB, so a colour-only cut
 * still registers. Keep only three frames and a scalar difference per frame.
 */
const MAX_EXAMPLES = 12;
export const SAMPLE_WIDTH = 96;
export const SAMPLE_HEIGHT = 96;
const PIXELS = SAMPLE_WIDTH * SAMPLE_HEIGHT;

export function detectFrameSpikes(diffs, { spikeFactor = 3, minFloor = 0.03 } = {}) {
  const spikes = [];
  for (let i = 1; i < diffs.length - 1; i++) {
    const baseline = Math.max((diffs[i - 1] + diffs[i + 1]) / 2, 1e-4);
    if (diffs[i] >= minFloor && diffs[i] / baseline >= spikeFactor) {
      spikes.push({ index: i, value: diffs[i], ratio: Number((diffs[i] / baseline).toFixed(2)) });
    }
  }
  return spikes;
}

// A frame that disappears on the very next frame produces two high adjacent
// deltas. The one-sided detector alone misses precisely this sort of glitch.
export function detectPops(diffs, twoFrameDiffs) {
  const pops = [];
  for (let i = 1; i + 1 < diffs.length; i++) {
    const jump = Math.min(diffs[i], diffs[i + 1]);
    if (jump >= 0.015 && twoFrameDiffs[i + 1] < jump * 0.5) pops.push(i);
  }
  return pops;
}

// A conservative screen for rapid reversals, not a clinical certification.
// Maintain extrema per pixel, so simultaneous opposite flashes in different
// regions cannot cancel in a whole-frame average. Check red separately.
function flashTracker(fps) {
  const extreme = new Float32Array(PIXELS);
  const direction = new Int8Array(PIXELS);
  const changes = [];
  const flagged = [];
  let count = 0;
  return {
    observe(i, value, first) {
      const delta = value - extreme[i];
      if (first || direction[i] * delta > 0) {
        extreme[i] = value;
      } else if (Math.abs(delta) >= 25.5) {
        direction[i] = Math.sign(delta);
        extreme[i] = value;
        count++;
      }
    },
    endFrame(index) {
      if (count >= PIXELS * 0.25) {
        while (changes.length && index - changes[0] >= fps) changes.shift();
        changes.push(index);
        if (changes.length > 6 && flagged.length < MAX_EXAMPLES) flagged.push(index);
      }
      count = 0;
    },
    flagged,
  };
}

export function createMotionAudit(fps) {
  if (!Number.isFinite(fps) || fps <= 0) throw new Error('Motion QA needs a positive frame rate.');
  const luma = flashTracker(fps);
  const red = flashTracker(fps);
  const diffs = [], twoFrameDiffs = [], blank = [];
  let prev, before, run = 0, longest = 0, frozenAt = 0, blankCount = 0;

  function push(frame) {
    if (frame.length !== PIXELS * 3) throw new Error('Incomplete RGB frame in motion QA.');
    const index = diffs.length;
    let delta = 0, returnDelta = 0, min = 255, max = 0;
    for (let i = 0, p = 0; p < PIXELS; i += 3, p++) {
      const r = frame[i], g = frame[i + 1], b = frame[i + 2];
      const y = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      min = Math.min(min, y);
      max = Math.max(max, y);
      luma.observe(p, y, !prev);
      red.observe(p, r >= 0.8 * (r + g + b) ? Math.max(0, r - g - b) : 0, !prev);
      if (prev) delta += Math.abs(r - prev[i]) + Math.abs(g - prev[i + 1]) + Math.abs(b - prev[i + 2]);
      if (before) returnDelta += Math.abs(r - before[i]) + Math.abs(g - before[i + 1]) + Math.abs(b - before[i + 2]);
    }
    luma.endFrame(index);
    red.endFrame(index);
    if (max - min < 12) {
      blankCount++;
      if (blank.length < MAX_EXAMPLES) blank.push(index);
    }
    diffs.push(delta / (frame.length * 255));
    twoFrameDiffs.push(returnDelta / (frame.length * 255));
    run = prev && diffs[index] < 1e-5 ? run + 1 : 0;
    if (run > longest) {
      longest = run;
      frozenAt = index - run;
    }
    before = prev;
    prev = frame;
  }

  function finish() {
    const errors = [];
    const times = (indices) => indices.slice(0, MAX_EXAMPLES).map((i) => +(i / fps).toFixed(4));
    const pops = detectPops(diffs, twoFrameDiffs);
    const popEdges = new Set(pops.flatMap((i) => [i, i + 1]));
    const cuts = detectFrameSpikes([...diffs, 0]).filter(({ index }) => !popEdges.has(index));
    const flashes = [...new Set([...luma.flagged, ...red.flagged])].sort((a, b) => a - b);
    if (!diffs.length) errors.push('No frames decoded for motion QA.');
    if (blankCount) errors.push(`${blankCount} blank/flat frames at ${times(blank)}s.`);
    if (longest >= fps) errors.push(`Frozen for ${(longest / fps).toFixed(2)}s from ${(frozenAt / fps).toFixed(3)}s.`);
    if (pops.length) errors.push(`${pops.length} single-frame pops at ${times(pops)}s.`);
    if (cuts.length) errors.push(`${cuts.length} hard cuts at ${times(cuts.map((c) => c.index))}s.`);
    if (flashes.length) errors.push(`Photosensitivity alert at ${times(flashes)}s. Rapid brightness or saturated red changes cover ≥25% of the image.`);
    return {
      ok: !errors.length, errors, frames: diffs.length, fps,
      blankCount, longestHoldSeconds: longest / fps,
      popCount: pops.length, pops: times(pops),
      cutCount: cuts.length, cuts: cuts.slice(0, MAX_EXAMPLES),
      flashSeconds: times(flashes),
    };
  }
  return { push, finish };
}
