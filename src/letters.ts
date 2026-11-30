/**
 * Glyph definitions.
 *
 * Coordinates live in a 100 × 100 box (x → right, y → down). Capitals sit between y = 8 (top)
 * and y = 92 (baseline). Each stroke is an SVG path written IN THE DIRECTION IT MUST BE TRACED
 * (French maternelle conventions: top → bottom, left → right). Its start is the red dot.
 *
 * To add lowercase letters or digits later: add entries with another `set` ('lower', 'digit')
 * and, if needed, a different `box` (e.g. lowercase x-height). Nothing else depends on A-Z.
 */

import type { ThemeId } from './themes/types';

export interface StrokeDef {
  /** SVG path data, drawn in tracing direction. */
  d: string;
}

export interface RewardWord {
  /** Full word with article, lowercase (shown in script on the word screen). */
  text: string;
  /** The word alone (used to highlight the initial letter). */
  word: string;
  /** Illustration key (SVG drawing / Lottie file name). */
  picture: string;
}

/**
 * Optional route hint for the reward animation: which strokes vehicles travel, in what order.
 * Each route is a list of [strokeIndex, reversed]. When omitted, routes are built automatically by
 * chaining strokes whose ends touch.
 */
export type RouteHint = Array<Array<[number, boolean]>>;

export interface GlyphDef {
  id: string;
  /** Character shown in menus. */
  char: string;
  set: 'upper' | 'lower' | 'digit';
  strokes: StrokeDef[];
  theme: ThemeId;
  word: RewardWord;
  routes?: RouteHint;
}

export const GLYPHS: GlyphDef[] = [
  {
    id: 'A',
    char: 'A',
    set: 'upper',
    theme: 'train',
    strokes: [
      { d: 'M50 8 L15 92' }, // trait gauche : du sommet vers le bas à gauche
      { d: 'M50 8 L85 92' }, // trait droit : du sommet vers le bas à droite
      { d: 'M29 62 L71 62' }, // barre : de gauche à droite
    ],
    word: { text: 'un ananas', word: 'ananas', picture: 'ananas' },
  },
  {
    id: 'B',
    char: 'B',
    set: 'upper',
    theme: 'train',
    strokes: [
      { d: 'M24 8 L24 92' }, // barre verticale, de haut en bas
      { d: 'M24 8 L50 8 C78 8 78 48 50 48 L24 48' }, // boucle du haut
      { d: 'M24 48 L53 48 C84 48 84 92 53 92 L24 92' }, // boucle du bas
    ],
    word: { text: 'une baleine', word: 'baleine', picture: 'baleine' },
  },
  {
    id: 'C',
    char: 'C',
    set: 'upper',
    theme: 'train',
    strokes: [
      { d: 'M80 24 C72 12 62 8 50 8 C27 8 13 28 13 50 C13 72 27 92 50 92 C62 92 72 88 80 76' }, // de haut à droite, vers la gauche, jusqu'en bas à droite
    ],
    word: { text: 'un camion', word: 'camion', picture: 'camion' },
  },
];

/** The full alphabet shown on the home screen; letters without data are shown but locked for now. */
export const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

export const glyphById = (id: string) => GLYPHS.find((g) => g.id === id);
