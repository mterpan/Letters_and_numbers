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

/** Cursive "l" loops in one gesture (a prolate cycloid): up, round over the top to the left, down. */
export function loopsPath(x0: number, y: number, count: number, width: number, loopW: number, height: number): string {
  const a = width / (2 * Math.PI * count); // advance per radian
  const pts: string[] = [];
  const t0 = -Math.PI;
  const t1 = 2 * Math.PI * (count - 1) + Math.PI;
  const n = 90 * count;
  for (let i = 0; i <= n; i++) {
    const t = t0 + ((t1 - t0) * i) / n;
    const px = x0 + a * (t - t0) - loopW * Math.sin(t);
    const py = y - height * Math.cos(t);
    pts.push(`${i ? 'L' : 'M'}${f(px)} ${f(py)}`);
  }
  return pts.join(' ');
}

/** Spiral from the outside to the centre, counter-clockwise on screen, starting on the right. */
export function spiralPath(cx: number, cy: number, r0: number, r1: number, turns: number): string {
  const pts: string[] = [];
  const n = Math.round(80 * turns);
  for (let i = 0; i <= n; i++) {
    const k = i / n;
    const ang = -k * turns * 2 * Math.PI; // negative = counter-clockwise with y pointing down
    const r = r0 + (r1 - r0) * k;
    pts.push(`${i ? 'L' : 'M'}${f(cx + Math.cos(ang) * r)} ${f(cy + Math.sin(ang) * r)}`);
  }
  return pts.join(' ');
}

const word = (text: string, w: string, picture: string) => ({ text, word: w, picture });

export const SHAPES: TraceItem[] = [
  {
    id: 'verticales',
    char: '|||',
    set: 'shape',
    theme: 'pluie',
    // three lines, each from top to bottom, left to right
    strokes: [26, 50, 74].map((x) => ({ d: `M${x} 18 L${x} 82` })),
    word: word('des traits debout', 'traits', 'pluie'),
  },
  {
    id: 'horizontales',
    char: '☰',
    set: 'shape',
    theme: 'voiture',
    // three lines, each from left to right, top to bottom
    strokes: [24, 50, 76].map((y) => ({ d: `M16 ${y} L84 ${y}` })),
    word: word('des traits couchés', 'traits', 'route'),
  },
  {
    id: 'obliques',
    char: '\\\\',
    set: 'shape',
    theme: 'toboggan',
    // three slides, each from top-left down to bottom-right
    strokes: [12, 37, 62].map((x) => ({ d: `M${x} 20 L${x + 26} 80` })),
    word: word('des traits penchés', 'traits', 'toboggan'),
  },
  {
    id: 'ponts',
    char: '∩∩',
    set: 'shape',
    theme: 'mare',
    // four arches in one gesture, left to right
    strokes: [{ d: Array.from({ length: 4 }, (_, i) => `${i ? '' : 'M6 66 '}C${6 + i * 22} 26 ${28 + i * 22} 26 ${28 + i * 22} 66`).join(' ') }],
    word: word('des ponts', 'ponts', 'mare'),
  },
  {
    id: 'coupes',
    char: '∪∪',
    set: 'shape',
    theme: 'guirlandes',
    // four cups in one gesture, left to right
    strokes: [{ d: Array.from({ length: 4 }, (_, i) => `${i ? '' : 'M6 34 '}C${6 + i * 22} 74 ${28 + i * 22} 74 ${28 + i * 22} 34`).join(' ') }],
    word: word('des coupes', 'coupes', 'guirlandes'),
  },
  {
    id: 'vagues',
    char: '∿',
    set: 'shape',
    theme: 'mer',
    // three waves in one gesture, left to right
    strokes: [{ d: wavePath(4, 50, 31, 13, 3) }],
    word: word('des vagues', 'vagues', 'mer'),
  },
  {
    id: 'zigzags',
    char: '/\\/',
    set: 'shape',
    theme: 'montagnes',
    // up and down in one gesture, starting at the bottom left: three peaks
    strokes: [{ d: 'M8 74 L22 26 L36 74 L50 26 L64 74 L78 26 L92 74' }],
    word: word('des zigzags', 'zigzags', 'montagnes'),
  },
  {
    id: 'creneaux',
    char: '⊓⊓',
    set: 'shape',
    theme: 'chateau',
    // battlements in one gesture: up, across, down, across…
    strokes: [{ d: 'M5 70 V30 H23 V70 H41 V30 H59 V70 H77 V30 H95 V70' }],
    word: word('des créneaux', 'créneaux', 'chateau'),
  },
  {
    id: 'rond',
    char: '○',
    set: 'shape',
    theme: 'soleil',
    closed: true,
    // from the top, counter-clockwise (to the left first), back to the start
    strokes: [{ d: 'M50 14 A36 36 0 0 0 50 86 A36 36 0 0 0 50 14' }],
    word: word('un rond', 'rond', 'soleil'),
  },
  {
    id: 'boucles',
    char: 'ℓℓ',
    set: 'shape',
    theme: 'looping',
    // three loops in one gesture, like attached cursive l
    strokes: [{ d: loopsPath(8, 52, 3, 84, 15, 26) }],
    word: word('des boucles', 'boucles', 'looping'),
  },
  {
    id: 'spirale',
    char: '@',
    set: 'shape',
    theme: 'coquille',
    // from the outside to the centre
    strokes: [{ d: spiralPath(46, 54, 36, 6, 1.75) }],
    word: word('une spirale', 'spirale', 'escargot'),
  },
  {
    id: 'carre',
    char: '□',
    set: 'shape',
    theme: 'maison',
    closed: true,
    // from the top-left corner, down first, counter-clockwise, back to the start
    strokes: [{ d: 'M22 22 L22 78 L78 78 L78 22 L22 22' }],
    word: word('un carré', 'carré', 'maison'),
  },
  {
    id: 'triangle',
    char: '△',
    set: 'shape',
    theme: 'pizza',
    closed: true,
    // from the top, down to the left, across, back up to the start
    strokes: [{ d: 'M50 16 L14 80 L86 80 L50 16' }],
    word: word('un triangle', 'triangle', 'pizza'),
  },
];
