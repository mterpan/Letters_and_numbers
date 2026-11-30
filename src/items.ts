/** Data model shared by all collections (letters, digits, shapes). */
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
  /** optional pronunciation hint, as IPA in [[ ]] (when the spelling is misleading) */
  sayAs?: string;
}

/**
 * The SOUND of a letter (phonics, Montessori style), not its name.
 * The sounds are recorded by a parent in the app (src/screens/record.ts): the label and the kind
 * below drive what they are asked to say. Speech synthesis is never used for an isolated sound.
 */
export interface LetterSound {
  /** readable transcription for parents: "mmm", "gue", "a" */
  label: string;
  /** the sound in IPA (reference) */
  ipa: string;
  /**
   * hold   : continuous consonant, held ~0.9 s with no vowel ("mmm", "sss")
   * short  : plosive, very brief with the smallest possible "e" ("be", "gue")
   * vowel  : vowel sound, medium length ("a", "i")
   * breath : silent letter (H): a playful little breath, no phoneme
   */
  kind: 'hold' | 'short' | 'vowel' | 'breath';
}

/** One thing to trace (a letter, a digit, a shape), whatever its collection. */
export interface TraceItem {
  /** unique across all collections (it is the route id): "A", "3", "vagues" */
  id: string;
  /** short label for menus and parents' screens */
  char: string;
  set: 'upper' | 'lower' | 'digit' | 'shape';
  strokes: StrokeDef[];
  theme: ThemeId;
  /** letters: the reward word; digits: the number word ("trois"); shapes: the shape's name */
  word: RewardWord;
  /** digits: the value to count up to */
  value?: number;
  /** shapes: closed outline (round, square): the trace is done when the finger is back at the start */
  closed?: boolean;
}

/** A letter also has a sound (phonics). */
export interface Letter extends TraceItem {
  /** the sound the theme word really starts with: this is the one the app plays */
  sound: LetterSound;
  /** the letter's most common sound, when different (only said in the "big kids" mode) */
  altSound?: LetterSound;
}

/** Former name, kept where only letters are handled. */
export type GlyphDef = Letter;
