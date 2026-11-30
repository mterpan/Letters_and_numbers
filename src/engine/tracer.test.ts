import { describe, expect, it } from 'vitest';
import { samplePath, pointAt, concatPaths } from './geometry';
import { StrokeTracer, defaultTracerOptions } from './tracer';
import { buildTraceLoop, loopPoint, portalScale } from './routes';
import { LETTERS as GLYPHS } from '../letters';

const line = () => samplePath('M10 50 L90 50');
const opts = defaultTracerOptions(100, 0.09); // tolerance 9

/** Feed a finger trajectory from a→b in n steps. */
function swipe(t: StrokeTracer, from: [number, number], to: [number, number], n = 40) {
  const evs = [t.down({ x: from[0], y: from[1] })];
  for (let i = 1; i <= n; i++) {
    evs.push(t.move({ x: from[0] + ((to[0] - from[0]) * i) / n, y: from[1] + ((to[1] - from[1]) * i) / n }));
  }
  t.up();
  return evs;
}

describe('geometry', () => {
  it('samples a path at regular arc length', () => {
    const p = line();
    expect(p.length).toBeCloseTo(80, 3);
    expect(pointAt(p, 40)).toEqual({ x: 50, y: 50 });
  });

  it('concatenates reversed paths into one route', () => {
    const a = samplePath('M50 8 L15 92');
    const b = samplePath('M50 8 L85 92');
    const r = concatPaths([{ path: a, reverse: true }, { path: b }]);
    expect(pointAt(r, 0).x).toBeCloseTo(15, 3);
    expect(pointAt(r, r.length).x).toBeCloseTo(85, 3);
    expect(r.length).toBeCloseTo(a.length + b.length, 1);
  });
});

describe('StrokeTracer', () => {
  it('progresses along the path when following it in the right direction', () => {
    const t = new StrokeTracer(line(), opts);
    t.down({ x: 10, y: 50 });
    t.move({ x: 30, y: 51 });
    expect(t.progress).toBeGreaterThan(18);
    expect(t.progress).toBeLessThan(22);
    t.move({ x: 50, y: 49 });
    expect(t.ratio).toBeCloseTo(0.5, 1);
    expect(t.done).toBe(false);
  });

  it('completes a full correct stroke', () => {
    const t = new StrokeTracer(line(), opts);
    const evs = swipe(t, [10, 50], [90, 50]);
    expect(evs).toContain('complete');
    expect(t.done).toBe(true);
    expect(t.ratio).toBe(1);
  });

  it('rejects a stroke traced in the wrong direction', () => {
    const t = new StrokeTracer(line(), opts);
    const evs = swipe(t, [90, 50], [10, 50]);
    expect(evs[0]).toBe('ignored'); // the touch does not start at the start dot
    // even if it reaches the start, moving backwards from it gives nothing
    expect(t.progress).toBeLessThan(opts.tolerance);
    expect(t.done).toBe(false);
  });

  it('never moves backwards once progress was made', () => {
    const t = new StrokeTracer(line(), opts);
    swipe(t, [10, 50], [60, 50]);
    const reached = t.progress;
    t.down({ x: 60, y: 50 });
    t.move({ x: 40, y: 50 });
    t.move({ x: 20, y: 50 });
    expect(t.progress).toBe(reached);
  });

  it('accepts a finger within tolerance', () => {
    const t = new StrokeTracer(line(), opts);
    const evs = swipe(t, [10, 50 + 7], [90, 50 + 7]); // 7 units off, tolerance 9
    expect(evs).toContain('complete');
  });

  it('stops progressing when the finger strays beyond tolerance', () => {
    const t = new StrokeTracer(line(), opts);
    t.down({ x: 10, y: 50 });
    t.move({ x: 40, y: 50 });
    const before = t.progress;
    t.move({ x: 40, y: 50 + 15 }); // 15 units off
    t.move({ x: 70, y: 50 + 15 });
    expect(t.progress).toBe(before);
    expect(t.done).toBe(false);
  });

  it('resumes where the child stopped after lifting the finger', () => {
    const t = new StrokeTracer(line(), opts);
    swipe(t, [10, 50], [50, 50]);
    expect(t.ratio).toBeCloseTo(0.5, 1);
    // touching back at the very start does nothing (too far from progress head)
    expect(t.down({ x: 10, y: 50 })).toBe('ignored');
    const evs = swipe(t, [50, 50], [90, 50]);
    expect(evs).toContain('complete');
  });

  it('cannot shortcut across a curve (C shape)', () => {
    const c = samplePath(GLYPHS.find((g) => g.id === 'C')!.strokes[0].d);
    const t = new StrokeTracer(c, opts);
    // Jump straight from the start (top right) to the end (bottom right)
    const evs = swipe(t, [80, 24], [80, 76]);
    expect(evs.includes('complete')).toBe(false);
    expect(t.ratio).toBeLessThan(0.2);
  });

  it('traces a closed letter (O) all the way round, without completing at the start', () => {
    const o = samplePath(GLYPHS.find((g) => g.id === 'O')!.strokes[0].d);
    const t = new StrokeTracer(o, opts);
    expect(t.down(o.pts[0])).not.toBe('ignored');
    // wiggling around the start dot does not count as finishing the loop
    t.move({ x: 52, y: 9 });
    t.move({ x: 48, y: 7 });
    expect(t.done).toBe(false);
    const evs: string[] = [];
    for (let i = 0; i < o.pts.length; i += 3) evs.push(t.move(o.pts[i]));
    evs.push(t.move(o.pts[o.pts.length - 1]));
    expect(evs).toContain('complete');
  });

  it('follows a fast swipe with few pointer samples', () => {
    const t = new StrokeTracer(line(), opts);
    t.down({ x: 10, y: 50 });
    t.move({ x: 18, y: 50 });
    t.move({ x: 26, y: 50 });
    expect(t.progress).toBeGreaterThan(14);
  });
});

describe('trace loop (reward path)', () => {
  const loopOf = (id: string) => buildTraceLoop(GLYPHS.find((g) => g.id === id)!.strokes.map((s) => samplePath(s.d)), 50);
  const kinds = (id: string) => loopOf(id).segments.map((s) => (s.kind === 'gap' ? 'gap' : s.stroke));

  it('replays A stroke by stroke, in tracing order and direction, with hidden gaps between', () => {
    expect(kinds('A')).toEqual([0, 'gap', 1, 'gap', 2, 'gap']);
    const loop = loopOf('A');
    expect(loopPoint(loop, 0)).toEqual({ x: 50, y: 8 }); // start dot of stroke 1 (apex)
    const bar = loop.segments[4];
    expect(loopPoint(loop, bar.s0 + 1).x).toBeLessThan(loopPoint(loop, bar.s1 - 1).x); // bar left → right
  });

  it('never moves between strokes: inside a gap the point stays on a portal', () => {
    const loop = loopOf('A');
    const gap = loop.segments[1];
    expect(loopPoint(loop, gap.s0 + 5).x).toBeCloseTo(15, 0); // still at the end of stroke 1
    expect(loopPoint(loop, gap.s1 - 5)).toEqual({ x: 50, y: 8 }); // already at the start of stroke 2
  });

  it('hides vehicles in gaps and grows them out of the start dot', () => {
    const loop = loopOf('A');
    const gap = loop.segments[1];
    expect(portalScale(loop, (gap.s0 + gap.s1) / 2, 5)).toBe(0);
    expect(portalScale(loop, 40, 5)).toBe(1);
    expect(portalScale(loop, 0, 5)).toBeCloseTo(0.5, 5); // centre on the start dot: half out
  });

  it('chains touching strokes without disappearing (B bowls)', () => {
    expect(kinds('B')).toEqual([0, 'gap', 1, 2, 'gap']);
  });

  it('runs C in its tracing direction then starts again', () => {
    expect(kinds('C')).toEqual([0, 'gap']);
    expect(loopPoint(loopOf('C'), 0).x).toBeCloseTo(80, 1);
  });
});
