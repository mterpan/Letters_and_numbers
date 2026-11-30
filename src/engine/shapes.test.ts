/**
 * The tracing engine on the Shapes and Digits collections: long single-gesture paths with many
 * changes of direction (zigzags, battlements, loops, waves, spiral) and closed shapes (round,
 * square, triangle, 0, 8), which are complete only when the finger is back at the start.
 */
import { describe, expect, it } from 'vitest';
import { samplePath, pointAt, type SampledPath, type Pt } from './geometry';
import { StrokeTracer, defaultTracerOptions } from './tracer';
import { SHAPES } from '../shapes';
import { NUMBERS } from '../numbers';
import { COLLECTIONS } from '../collections';

const shapeOpts = defaultTracerOptions(100, 0.09 * COLLECTIONS.formes.toleranceScale);
const digitOpts = defaultTracerOptions(100, 0.09 * COLLECTIONS.chiffres.toleranceScale);

/** A finger following the path, with a little wobble, in small steps. */
function follow(t: StrokeTracer, p: SampledPath, opts: { from?: number; to?: number; wobble?: number; step?: number } = {}) {
  const from = opts.from ?? 0;
  const to = opts.to ?? p.length;
  const step = opts.step ?? 1.5;
  const evs: string[] = [];
  const at = (sp: number): Pt => {
    const q = pointAt(p, sp);
    const w = (opts.wobble ?? 2) * Math.sin(sp * 0.37);
    return { x: q.x + w, y: q.y - w * 0.6 };
  };
  evs.push(t.down(at(from)));
  for (let sp = from + step; sp <= to + 0.001; sp += step) evs.push(t.move(at(Math.min(sp, to))));
  return evs;
}

const shape = (id: string) => SHAPES.find((s) => s.id === id)!;
const digit = (n: number) => NUMBERS.find((d) => d.value === n)!;

describe('shapes: long single-gesture paths', () => {
  for (const id of ['vagues', 'zigzags', 'creneaux', 'ponts', 'coupes', 'boucles', 'spirale']) {
    it(`${id}: one continuous gesture is followed to the end`, () => {
      const p = samplePath(shape(id).strokes[0].d);
      const t = new StrokeTracer(p, shapeOpts);
      const evs = follow(t, p);
      expect(evs[0]).not.toBe('ignored');
      expect(evs).toContain('complete');
      expect(t.done).toBe(true);
    });
  }

  it('zigzags: no tracking lost at the sharp points (progress never stalls on a tip)', () => {
    const p = samplePath(shape('zigzags').strokes[0].d);
    const t = new StrokeTracer(p, shapeOpts);
    t.down(pointAt(p, 0));
    let last = 0;
    for (let sp = 1; sp <= p.length; sp += 1) {
      t.move(pointAt(p, sp));
      // the finger is exactly on the line: progress follows it closely, tips included
      expect(sp - t.progress).toBeLessThan(3);
      expect(t.progress).toBeGreaterThanOrEqual(last);
      last = t.progress;
    }
    expect(t.done).toBe(true);
  });

  it('zigzags: cutting straight across the bottom to the next peak does not count', () => {
    const p = samplePath(shape('zigzags').strokes[0].d);
    const t = new StrokeTracer(p, shapeOpts);
    // up the first leg to the first peak (22, 26)
    follow(t, p, { to: 50, wobble: 0 });
    const before = t.progress;
    // jump horizontally to the second peak (50, 26) without going down
    for (let x = 22; x <= 50; x += 1) t.move({ x, y: 26 });
    expect(t.progress).toBeLessThan(before + 12);
  });

  it('loops: crossing the line at the bottom of a loop does not skip the loop', () => {
    const p = samplePath(shape('boucles').strokes[0].d);
    const t = new StrokeTracer(p, shapeOpts);
    follow(t, p, { to: p.length * 0.15, wobble: 0 });
    const before = t.progress;
    // the finger slides right along the bottom instead of going up into the loop
    const here = pointAt(p, before);
    for (let x = here.x; x < here.x + 30; x += 1) t.move({ x, y: here.y });
    expect(t.progress).toBeLessThan(before + 14);
    expect(t.done).toBe(false);
  });

  it('spiral: the inner rings cannot be reached by jumping inwards', () => {
    const p = samplePath(shape('spirale').strokes[0].d);
    const t = new StrokeTracer(p, shapeOpts);
    t.down(pointAt(p, 0));
    // straight to the centre
    const c = pointAt(p, p.length);
    for (let k = 1; k <= 30; k++) t.move({ x: pointAt(p, 0).x + ((c.x - pointAt(p, 0).x) * k) / 30, y: pointAt(p, 0).y + ((c.y - pointAt(p, 0).y) * k) / 30 });
    expect(t.done).toBe(false);
    expect(t.ratio).toBeLessThan(0.15);
  });

  it('a lifted finger resumes where it stopped, in the middle of a long gesture', () => {
    const p = samplePath(shape('vagues').strokes[0].d);
    const t = new StrokeTracer(p, shapeOpts);
    follow(t, p, { to: p.length * 0.5 });
    t.up();
    const mid = t.progress;
    expect(t.down(pointAt(p, 0))).toBe('ignored'); // not from the start again
    expect(follow(t, p, { from: mid })).toContain('complete');
  });
});

describe('closed shapes: complete only back at the start', () => {
  const closed = [...SHAPES.filter((s) => s.closed), ...NUMBERS.filter((d) => d.closed)];
  it('the closed items are the round, the square, the triangle, 0 and 8', () => {
    expect(closed.map((c) => c.id).sort()).toEqual(['0', '8', 'carre', 'rond', 'triangle'].sort());
  });

  for (const item of closed) {
    const opts = item.set === 'digit' ? digitOpts : shapeOpts;
    it(`${item.id}: the path ends where it starts`, () => {
      const p = samplePath(item.strokes[0].d);
      const a = p.pts[0];
      const b = p.pts[p.pts.length - 1];
      expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeLessThan(0.5);
    });

    it(`${item.id}: stopping just before the start is not complete; closing it is`, () => {
      const p = samplePath(item.strokes[0].d);
      const t = new StrokeTracer(p, opts);
      follow(t, p, { to: p.length * 0.85 });
      expect(t.done).toBe(false);
      expect(follow(t, p, { from: t.progress })).toContain('complete');
    });

    it(`${item.id}: putting the finger down at the start does not finish it at once (start = end)`, () => {
      const p = samplePath(item.strokes[0].d);
      const t = new StrokeTracer(p, opts);
      const ev = t.down(pointAt(p, 0));
      t.move(pointAt(p, 0.5));
      expect(ev).not.toBe('complete');
      expect(t.done).toBe(false);
      expect(t.ratio).toBeLessThan(0.1);
    });

    it(`${item.id}: going round the wrong way does not count`, () => {
      const p = samplePath(item.strokes[0].d);
      const t = new StrokeTracer(p, opts);
      t.down(pointAt(p, 0));
      for (let sp = p.length; sp > p.length * 0.5; sp -= 1.5) t.move(pointAt(p, sp));
      expect(t.done).toBe(false);
      expect(t.ratio).toBeLessThan(0.15);
    });
  }
});

describe('digits', () => {
  it('every digit can be traced stroke by stroke', () => {
    for (const d of NUMBERS) {
      for (const st of d.strokes) {
        const p = samplePath(st.d);
        const t = new StrokeTracer(p, digitOpts);
        expect(follow(t, p, { wobble: 1.5 }), `digit ${d.id}`).toContain('complete');
      }
    }
  });

  it('4 and 5 have two strokes; the 5 has its top bar last; the 7 has no bar', () => {
    expect(digit(4).strokes).toHaveLength(2);
    expect(digit(5).strokes).toHaveLength(2);
    const bar = samplePath(digit(5).strokes[1].d);
    expect(Math.abs(bar.pts[0].y - bar.pts[bar.pts.length - 1].y)).toBeLessThan(0.5); // horizontal
    expect(digit(7).strokes).toHaveLength(1);
  });

  it('0 starts at the top and goes to the left first (counter-clockwise)', () => {
    const p = samplePath(digit(0).strokes[0].d);
    expect(p.pts[0].y).toBeLessThan(10);
    expect(pointAt(p, 5).x).toBeLessThan(p.pts[0].x);
  });

  it('each digit counts its own value', () => {
    NUMBERS.forEach((d, i) => expect(d.value).toBe(i));
  });
});
