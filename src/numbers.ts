/**
 * The Digits collection (0–9). Same item format as the letters (items.ts), same 100 × 100 box
 * (top at y = 8, baseline at y = 92). Strokes follow the French maternelle writing models: written
 * in tracing direction, the start of each stroke is the red dot.
 */
import type { TraceItem } from './items';

const digit = (n: number, theme: TraceItem['theme'], name: string, strokes: string[], closed = false): TraceItem => ({
  id: String(n),
  char: String(n),
  set: 'digit',
  strokes: strokes.map((d) => ({ d })),
  theme,
  value: n,
  closed,
  word: { text: name, word: name, picture: theme },
});

export const NUMBER_WORDS = ['zéro', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix'];

export const NUMBERS: TraceItem[] = [
  // from the top, counter-clockwise (to the left first), back to the start
  digit(0, 'fusee', 'zéro', ['M50 8 C28 8 18 30 18 50 C18 72 28 92 50 92 C72 92 82 72 82 50 C82 30 72 8 50 8'], true),
  // a little slanted climb to the top, then straight down (no foot)
  digit(1, 'avion', 'un', ['M30 30 L56 8 L56 92']),
  // round over the top to the right, diagonal down to the left, then along the bottom
  digit(2, 'bateau', 'deux', ['M22 28 C24 14 36 8 50 8 C66 8 78 18 78 32 C78 46 66 56 22 92 L80 92']),
  // two bellies: top one back to the middle, bottom one ending low on the left
  digit(3, 'voiture', 'trois', ['M24 18 C32 8 72 6 72 28 C72 44 56 50 44 50 C60 50 78 56 78 72 C78 96 32 98 22 82']),
  // ① down slanting to the left, then across; ② the long stroke, top to bottom, crossing it
  digit(4, 'train', 'quatre', ['M52 8 L18 64 L84 64', 'M64 22 L64 92']),
  // ① down, then the round belly; ② the top bar last
  digit(5, 'papillon', 'cinq', ['M28 8 L26 44 C34 38 44 36 52 36 C70 36 80 50 80 64 C80 82 66 92 50 92 C38 92 28 86 22 78', 'M28 8 L76 8']),
  // from the top right, down round the left, the loop closes in the middle
  digit(6, 'grenouille', 'six', ['M72 14 C64 9 57 8 50 8 C30 8 20 32 20 58 C20 80 34 92 50 92 C68 92 80 80 80 64 C80 48 68 38 52 38 C36 38 24 48 20 60']),
  // across the top, then slanting down (no bar)
  digit(7, 'dinosaure', 'sept', ['M20 8 L80 8 L40 92']),
  // from the top to the left, cross in the middle, round the bottom and back up to the top
  digit(8, 'otarie', 'huit', ['M56 9 C44 6 26 10 26 28 C26 44 44 47 50 50 C58 53 76 58 76 72 C76 86 64 92 50 92 C36 92 24 86 24 72 C24 58 42 53 50 50 C56 47 74 44 74 28 C74 14 64 9 56 9'], true),
  // round counter-clockwise from the top right, then straight down
  digit(9, 'quilles', 'neuf', ['M76 30 C76 16 64 8 50 8 C34 8 24 18 24 32 C24 46 36 54 50 54 C64 54 76 46 76 30 L76 92']),
];
