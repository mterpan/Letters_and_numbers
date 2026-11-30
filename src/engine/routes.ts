import { type Pt, type SampledPath, dist, pointAt, angleAt } from './geometry';

/**
 * The reward replays the child's tracing: vehicles run every stroke in the order and direction it
 * was traced. Nothing travels between strokes: at the end of a stroke the vehicle disappears into
 * the end point, and it comes back out of the start dot of the next stroke, exactly like the child
 * lifting the finger and putting it down on the next red dot. After the last stroke it starts again.
 *
 * The loop is a 1-D track: strokes laid end to end, separated by invisible "gap" segments (where the
 * vehicle is hidden). Strokes that touch (the two bowls of B) follow each other without a gap.
 */
export interface LoopSegment {
  kind: 'stroke' | 'gap';
  /** stroke index for 'stroke' segments */
  stroke: number;
  /** range on the loop */
  s0: number;
  s1: number;
}

export interface TraceLoop {
  strokes: SampledPath[];
  segments: LoopSegment[];
  length: number;
}

/** Strokes closer than this are chained without disappearing (B: top bowl ends where the bottom one starts). */
const TOUCH = 2.5;

export function buildTraceLoop(strokes: SampledPath[], gap = 50): TraceLoop {
  const segments: LoopSegment[] = [];
  let s = 0;
  strokes.forEach((path, i) => {
    segments.push({ kind: 'stroke', stroke: i, s0: s, s1: s + path.length });
    s += path.length;
    const next = strokes[(i + 1) % strokes.length];
    if (dist(path.pts[path.pts.length - 1], next.pts[0]) < TOUCH) return;
    segments.push({ kind: 'gap', stroke: -1, s0: s, s1: s + gap });
    s += gap;
  });
  return { strokes, segments, length: s };
}

const wrap = (x: number, L: number) => ((x % L) + L) % L;

export function segmentIndexAt(loop: TraceLoop, s: number): number {
  const x = wrap(s, loop.length);
  const i = loop.segments.findIndex((g) => x >= g.s0 && x < g.s1);
  return i < 0 ? loop.segments.length - 1 : i;
}

const prevSeg = (loop: TraceLoop, i: number) => loop.segments[(i - 1 + loop.segments.length) % loop.segments.length];
const nextSeg = (loop: TraceLoop, i: number) => loop.segments[(i + 1) % loop.segments.length];

/**
 * Point on the loop. Inside a gap, the point stays pinned to the nearest portal (end of the
 * previous stroke, or start of the next one).
 */
export function loopPoint(loop: TraceLoop, s: number): Pt {
  const x = wrap(s, loop.length);
  const i = segmentIndexAt(loop, x);
  const g = loop.segments[i];
  if (g.kind === 'stroke') return pointAt(loop.strokes[g.stroke], x - g.s0);
  const before = prevSeg(loop, i);
  const after = nextSeg(loop, i);
  return x - g.s0 < g.s1 - x ? pointAt(loop.strokes[before.stroke], loop.strokes[before.stroke].length) : pointAt(loop.strokes[after.stroke], 0);
}

/** Direction of travel (radians) at s; inside a gap, the direction at the nearest portal. */
export function loopAngle(loop: TraceLoop, s: number): number {
  const x = wrap(s, loop.length);
  const i = segmentIndexAt(loop, x);
  const g = loop.segments[i];
  if (g.kind === 'stroke') return angleAt(loop.strokes[g.stroke], x - g.s0, 1.5);
  const before = prevSeg(loop, i);
  const after = nextSeg(loop, i);
  const pb = loop.strokes[before.stroke];
  return x - g.s0 < g.s1 - x ? angleAt(pb, pb.length, 1.5) : angleAt(loop.strokes[after.stroke], 0, 1.5);
}

/**
 * Visible size (0…1) of a vehicle whose centre is at s and whose half-length is `half`:
 * it shrinks into the end point of a stroke and grows out of the start dot of the next one.
 */
export function portalScale(loop: TraceLoop, s: number, half: number): number {
  const x = wrap(s, loop.length);
  const i = segmentIndexAt(loop, x);
  const g = loop.segments[i];
  const ramp = (v: number) => Math.max(0, Math.min(1, v / (2 * half)));
  if (g.kind === 'gap') {
    if (x - g.s0 < half) return ramp(g.s0 + half - x);
    if (g.s1 - x < half) return ramp(x - (g.s1 - half));
    return 0;
  }
  let k = 1;
  if (nextSeg(loop, i).kind === 'gap' && x > g.s1 - half) k = Math.min(k, ramp(g.s1 + half - x));
  if (prevSeg(loop, i).kind === 'gap' && x < g.s0 + half) k = Math.min(k, ramp(x - (g.s0 - half)));
  return k;
}
