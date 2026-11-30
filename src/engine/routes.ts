import { type Pt, type SampledPath, dist, pointAt, angleAt, resample } from './geometry';

/**
 * The reward replays the child's tracing: vehicles run every stroke in the order and direction it
 * was traced. Between the end of a stroke and the start of the next one they jump through the air
 * along a smooth arc, and after the last stroke they jump back to the first: an endless loop.
 */
export interface LoopSegment {
  kind: 'stroke' | 'air';
  /** stroke index for 'stroke' segments */
  stroke: number;
  /** arc-length range on the loop path */
  s0: number;
  s1: number;
}

export interface TraceLoop {
  path: SampledPath;
  segments: LoopSegment[];
}

/** Gaps shorter than this are bridged on the ground (strokes that touch, like the bowls of B). */
const TOUCH = 2.5;

export function buildTraceLoop(strokes: SampledPath[], step = 0.5): TraceLoop {
  const raw: Pt[] = [];
  const cum: number[] = [];
  const segments: LoopSegment[] = [];
  const push = (p: Pt) => {
    const last = raw[raw.length - 1];
    if (last && dist(last, p) < 1e-6) return;
    cum.push(last ? cum[cum.length - 1] + dist(last, p) : 0);
    raw.push(p);
  };
  const here = () => (cum.length ? cum[cum.length - 1] : 0);
  // centre of the letter (mean of all stroke samples), used to bow jumps outward
  const all = strokes.flatMap((p) => p.pts);
  const centre = { x: all.reduce((t, p) => t + p.x, 0) / all.length, y: all.reduce((t, p) => t + p.y, 0) / all.length };

  strokes.forEach((path, i) => {
    const s0 = here();
    for (const p of path.pts) push(p);
    segments.push({ kind: 'stroke', stroke: i, s0, s1: here() });
    const next = strokes[(i + 1) % strokes.length];
    const a = path.pts[path.pts.length - 1];
    const b = next.pts[0];
    if (dist(a, b) < TOUCH) return;
    const s0Air = here();
    for (const p of airArc(path, next, centre)) push(p);
    segments.push({ kind: 'air', stroke: -1, s0: s0Air, s1: here() });
  });
  return { path: resample(raw, step, 'loop'), segments };
}

/**
 * Jump arc from the end of `from` to the start of `to`. It bows outward, away from the letter's
 * centre, so it never looks like the train is running a stroke backwards.
 */
function airArc(from: SampledPath, to: SampledPath, centre: Pt): Pt[] {
  const a = pointAt(from, from.length);
  const b = pointAt(to, 0);
  const d = dist(a, b);
  const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  let nx = -(b.y - a.y) / d;
  let ny = (b.x - a.x) / d;
  if ((mid.x - centre.x) * nx + (mid.y - centre.y) * ny < 0) {
    nx = -nx;
    ny = -ny;
  }
  const h = Math.max(16, d * 0.42);
  // leave a little along the stroke's own direction, then swing out and come back in
  const ta = angleAt(from, from.length, 1.5);
  const tb = angleAt(to, 0, 1.5);
  const k = Math.min(10, d * 0.15);
  const p1 = { x: a.x + nx * h + Math.cos(ta) * k, y: a.y + ny * h + Math.sin(ta) * k };
  const p2 = { x: b.x + nx * h - Math.cos(tb) * k, y: b.y + ny * h - Math.sin(tb) * k };
  const n = Math.max(8, Math.ceil(d / 0.5));
  const out: Pt[] = [];
  for (let i = 1; i < n; i++) {
    const t = i / n;
    const u = 1 - t;
    out.push({
      x: u * u * u * a.x + 3 * u * u * t * p1.x + 3 * u * t * t * p2.x + t * t * t * b.x,
      y: u * u * u * a.y + 3 * u * u * t * p1.y + 3 * u * t * t * p2.y + t * t * t * b.y,
    });
  }
  return out;
}

/** Height above the ground (0…1) at arc length s of the loop: a smooth hump over each air segment. */
export function altitudeAt(loop: TraceLoop, s: number): number {
  const L = loop.path.length;
  const x = ((s % L) + L) % L;
  for (const seg of loop.segments) {
    if (seg.kind !== 'air' || x < seg.s0 || x > seg.s1) continue;
    const len = seg.s1 - seg.s0;
    const t = (x - seg.s0) / len;
    return Math.sin(Math.PI * t) * Math.min(1, Math.max(0.45, len / 70));
  }
  return 0;
}

/** Segment containing arc length s (wrapped). */
export function segmentAt(loop: TraceLoop, s: number): LoopSegment {
  const L = loop.path.length;
  const x = ((s % L) + L) % L;
  return loop.segments.find((g) => x >= g.s0 && x <= g.s1) ?? loop.segments[0];
}
