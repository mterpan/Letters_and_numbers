import { describe, expect, it } from 'vitest';
import { samplePath, pointAt, concatPaths } from './geometry';
import { StrokeTracer, defaultTracerOptions } from './tracer';
import { buildRoutes } from './routes';
import { GLYPHS } from '../letters';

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

  it('follows a fast swipe with few pointer samples', () => {
    const t = new StrokeTracer(line(), opts);
    t.down({ x: 10, y: 50 });
    t.move({ x: 18, y: 50 });
    t.move({ x: 26, y: 50 });
    expect(t.progress).toBeGreaterThan(14);
  });
});

describe('routes', () => {
  it('chains A into an inverted-V route plus a separate bar', () => {
    const a = GLYPHS.find((g) => g.id === 'A')!;
    const routes = buildRoutes(a.strokes.map((s) => samplePath(s.d)), a.routes);
    expect(routes.length).toBe(2);
    expect(routes[0].closed).toBe(false);
    expect(pointAt(routes[0].path, 0).x).toBeCloseTo(15, 1);
  });

  it('keeps the tracing direction for a lone stroke (C)', () => {
    const c = GLYPHS.find((g) => g.id === 'C')!;
    const routes = buildRoutes(c.strokes.map((s) => samplePath(s.d)), c.routes);
    expect(routes[0].segments[0].reverse).toBe(false);
  });

  it('makes B a single closed loop', () => {
    const b = GLYPHS.find((g) => g.id === 'B')!;
    const routes = buildRoutes(b.strokes.map((s) => samplePath(s.d)), b.routes);
    expect(routes.length).toBe(1);
    expect(routes[0].closed).toBe(true);
  });
});
