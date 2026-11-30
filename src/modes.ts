/**
 * Age modes for the screen shown between two letters. One mode = one configuration: what is
 * shown, and what is played when the screen opens. Adding or adjusting a mode only touches this
 * table.
 */
import { load, save } from './storage';

export type ModeId = 'petit' | 'moyen' | 'grand';

/**
 * son    : the letter's sound (parent's recording), the letter pulses with it
 * sonMot : the sound, a short pause, then the word ("mmm… moto"), the picture moves
 * phrase : big kids' sentence ("La lettre M fait mmm, comme dans moto"); without a recording of
 *          it, the sound then the word
 */
export type Step = { play: 'son' | 'sonMot' | 'phrase' } | { pause: number };

export interface ModeConfig {
  id: ModeId;
  label: string;
  age: string;
  description: string;
  /** the word written under the picture: not at all, or in lowercase print letters */
  word: 'none' | 'lower';
  /** the initial of the word lights up each time its sound plays */
  lightInitial: boolean;
  /** capital and small letter shown side by side ("M m") instead of the traced capital alone */
  letterPair: boolean;
  /** played when the screen opens */
  intro: Step[];
}

export const MODES: Record<ModeId, ModeConfig> = {
  petit: {
    id: 'petit',
    label: 'Petit',
    age: '3 ans',
    description: 'Le son seulement : « mmm », « mmm », puis « mmm… moto ». Aucun texte, le nom de la lettre n’est jamais dit.',
    word: 'none',
    lightInitial: false,
    letterPair: false,
    intro: [{ play: 'son' }, { pause: 0.5 }, { play: 'son' }, { pause: 0.8 }, { play: 'sonMot' }],
  },
  moyen: {
    id: 'moyen',
    label: 'Moyen',
    age: '4 ans',
    description: 'Le son et le mot écrit en minuscules ; l’initiale s’allume quand son son est joué.',
    word: 'lower',
    lightInitial: true,
    letterPair: false,
    intro: [{ play: 'son' }, { pause: 0.5 }, { play: 'son' }, { pause: 0.8 }, { play: 'sonMot' }],
  },
  grand: {
    id: 'grand',
    label: 'Grand',
    age: '5 ans',
    description: '« La lettre M fait mmm, comme dans moto », avec le mot écrit et la majuscule à côté de la minuscule.',
    word: 'lower',
    lightInitial: true,
    letterPair: true,
    intro: [{ play: 'phrase' }],
  },
};

export const MODE_ORDER: ModeId[] = ['petit', 'moyen', 'grand'];

export function getMode(): ModeConfig {
  const id = load<ModeId>('mode', 'petit');
  return MODES[id] ?? MODES.petit;
}

export function setMode(id: ModeId) {
  save('mode', id);
}
