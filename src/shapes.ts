/**
 * The Shapes collection: pre-writing patterns (graphisme), in the usual maternelle order of
 * difficulty. Same item format as the letters (items.ts). A pattern is a short series traced
 * left to right, often in a single gesture.
 *
 * Coordinates: the same 100-unit scale as the letters, centred on (50, 50); a series may be wider
 * than tall (the stage frames each item on its own outline).
 */
import type { TraceItem } from './items';

const f = (n: number) => +n.toFixed(2);

/**
 * A smooth sine-like series as cubic Bézier arcs (exact enough for tracing): `count` periods of
 * width `period`, starting on the mid line at x0 and going UP first.
 */
export function wavePath(x0: number, y: number, period: number, amp: number, count: number): string {
  // one half period = one hump; control points at 1/3 and 2/3 with the height of a sine fit
  const h = period / 2;
  const k = amp * 1.333; // cubic hump whose peak reaches amp
  let d = `M${f(x0)} ${f(y)}`;
  for (let i = 0; i < count * 2; i++) {
    const xa = x0 + i * h;
    const up = i % 2 === 0 ? -1 : 1;
    d += ` C${f(xa + h * 0.36)} ${f(y + up * k)} ${f(xa + h * 0.64)} ${f(y + up * k)} ${f(xa + h)} ${f(y)}`;
  }
  return d;
}

export const SHAPES: TraceItem[] = [
  {
    id: 'vagues',
    char: '∿',
    set: 'shape',
    theme: 'mer',
    // three waves in one gesture, left to right
    strokes: [{ d: wavePath(4, 50, 31, 13, 3) }],
    word: { text: 'des vagues', word: 'vagues', picture: 'mer' },
  },
];
