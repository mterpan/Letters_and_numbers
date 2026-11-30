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
  /** optional pronunciation for the generated audio, as IPA in [[ ]] (when the default one is off) */
  sayAs?: string;
}

/**
 * The SOUND of a letter (phonics, Montessori style), not its name.
 * Audio files are generated once (scripts/generate-sounds) from the IPA below and shipped in
 * public/assets/audio/sons/: `<id>-son.mp3` (the sound), `<id>-mot.mp3` ("mmm… moto"),
 * `<id>-phrase.mp3` (big kids: "La lettre M fait mmm, comme dans moto").
 */
export interface LetterSound {
  /** readable transcription for parents: "mmm", "gue", "a" */
  label: string;
  /** IPA phonemes given to the speech engine (never the letter itself, which would be read "èm") */
  ipa: string;
  /**
   * hold   : continuous consonant, held ~0.9 s with no vowel ("mmm", "sss")
   * short  : plosive, very brief with the smallest possible "e" ("be", "gue")
   * vowel  : vowel sound, medium length ("a", "i")
   * breath : silent letter (H): a playful little breath, no phoneme
   */
  kind: 'hold' | 'short' | 'vowel' | 'breath';
}

export interface GlyphDef {
  id: string;
  /** Character shown in menus. */
  char: string;
  set: 'upper' | 'lower' | 'digit';
  strokes: StrokeDef[];
  theme: ThemeId;
  word: RewardWord;
  /** the sound the theme word really starts with: this is the one the app plays */
  sound: LetterSound;
  /** the letter's most common sound, when different (only said in the "big kids" mode) */
  altSound?: LetterSound;
}

export const GLYPHS: GlyphDef[] = [
  {
    id: 'A',
    char: 'A',
    set: 'upper',
    theme: 'avion',
    strokes: [
      { d: 'M50 8 L15 92' }, // trait gauche : du sommet vers le bas à gauche
      { d: 'M50 8 L85 92' }, // trait droit : du sommet vers le bas à droite
      { d: 'M29 62 L71 62' }, // barre : de gauche à droite
    ],
    word: { text: 'un avion', word: 'avion', picture: 'avion' },
    sound: { label: 'a', ipa: 'a', kind: 'vowel' },
  },
  {
    id: 'B',
    char: 'B',
    set: 'upper',
    theme: 'bateau',
    strokes: [
      { d: 'M24 8 L24 92' }, // barre verticale, de haut en bas
      { d: 'M24 8 L50 8 C78 8 78 48 50 48 L24 48' }, // boucle du haut
      { d: 'M24 48 L53 48 C84 48 84 92 53 92 L24 92' }, // boucle du bas
    ],
    word: { text: 'un bateau', word: 'bateau', picture: 'bateau' },
    sound: { label: 'be', ipa: 'bə', kind: 'short' },
  },
  {
    id: 'C',
    char: 'C',
    set: 'upper',
    theme: 'camion',
    strokes: [
      { d: 'M80 24 C72 12 62 8 50 8 C27 8 13 28 13 50 C13 72 27 92 50 92 C62 92 72 88 80 76' }, // de haut à droite, vers la gauche, jusqu'en bas à droite
    ],
    word: { text: 'un camion', word: 'camion', picture: 'camion' },
    sound: { label: 'ke', ipa: 'kə', kind: 'short' },
  },
  {
    id: 'D',
    char: 'D',
    set: 'upper',
    theme: 'dinosaure',
    strokes: [
      { d: 'M24 8 L24 92' }, // barre verticale, de haut en bas
      { d: 'M24 8 L42 8 C72 8 84 28 84 50 C84 72 72 92 42 92 L24 92' }, // le ventre, du haut vers le bas
    ],
    word: { text: 'un dinosaure', word: 'dinosaure', picture: 'dinosaure' },
    sound: { label: 'de', ipa: 'dø', kind: 'short' }, // le « e » écrit ø : la voix produit un « de » plus net
  },
  {
    id: 'E',
    char: 'E',
    set: 'upper',
    theme: 'escargot',
    strokes: [
      { d: 'M28 8 L28 92' }, // barre verticale, de haut en bas
      { d: 'M28 8 L76 8' }, // barre du haut, de gauche à droite
      { d: 'M28 50 L68 50' }, // barre du milieu
      { d: 'M28 92 L76 92' }, // barre du bas
    ],
    word: { text: 'un escargot', word: 'escargot', picture: 'escargot' },
    // « escargot » commence par « è » ; le son le plus courant du E (« e » de petit) va dans altSound
    sound: { label: 'è', ipa: 'ɛ', kind: 'vowel' },
    altSound: { label: 'e', ipa: 'ə', kind: 'vowel' },
  },
  {
    id: 'F',
    char: 'F',
    set: 'upper',
    theme: 'fusee',
    strokes: [
      { d: 'M28 8 L28 92' }, // barre verticale, de haut en bas
      { d: 'M28 8 L76 8' }, // barre du haut, de gauche à droite
      { d: 'M28 48 L66 48' }, // barre du milieu, de gauche à droite
    ],
    word: { text: 'une fusée', word: 'fusée', picture: 'fusee' },
    sound: { label: 'fff', ipa: 'f', kind: 'hold' },
  },
  {
    id: 'G',
    char: 'G',
    set: 'upper',
    theme: 'grenouille',
    strokes: [
      // d'un seul geste : comme un C, puis je remonte et je rentre vers le milieu
      { d: 'M80 24 C72 12 62 8 50 8 C27 8 13 28 13 50 C13 72 27 92 50 92 C68 92 82 82 82 66 L82 56 L58 56' },
    ],
    word: { text: 'une grenouille', word: 'grenouille', picture: 'grenouille' },
    sound: { label: 'gue', ipa: 'ɡə', kind: 'short' },
  },
  {
    id: 'H',
    char: 'H',
    set: 'upper',
    theme: 'helicoptere',
    strokes: [
      { d: 'M22 8 L22 92' }, // barre gauche, de haut en bas
      { d: 'M78 8 L78 92' }, // barre droite, de haut en bas
      { d: 'M22 50 L78 50' }, // barre du milieu, de gauche à droite
    ],
    word: { text: 'un hélicoptère', word: 'hélicoptère', picture: 'helicoptere' },
    // H ne fait pas de bruit : petit souffle ludique (modes Petit / Moyen), « H ne fait pas de bruit » en mode Grand
    sound: { label: '(souffle)', ipa: '', kind: 'breath' },
  },
  {
    id: 'I',
    char: 'I',
    set: 'upper',
    theme: 'igloo',
    strokes: [
      { d: 'M50 8 L50 92' }, // un trait, de haut en bas
    ],
    word: { text: 'un igloo', word: 'igloo', picture: 'igloo' },
    sound: { label: 'i', ipa: 'i', kind: 'vowel' },
  },
  {
    id: 'J',
    char: 'J',
    set: 'upper',
    theme: 'jungle',
    strokes: [
      { d: 'M66 8 L66 64 C66 84 56 92 43 92 C31 92 22 84 20 72' }, // je descends puis je tourne vers la gauche
    ],
    word: { text: 'la jungle', word: 'jungle', picture: 'jungle' },
    sound: { label: 'jjj', ipa: 'ʒ', kind: 'hold' },
  },
  {
    id: 'K',
    char: 'K',
    set: 'upper',
    theme: 'kayak',
    strokes: [
      { d: 'M26 8 L26 92' }, // barre verticale, de haut en bas
      { d: 'M76 8 L27 54' }, // le bras : d'en haut à droite vers la barre
      { d: 'M38 44 L78 92' }, // la jambe : vers le bas à droite
    ],
    word: { text: 'un kayak', word: 'kayak', picture: 'kayak' },
    sound: { label: 'ke', ipa: 'kə', kind: 'short' },
  },
  {
    id: 'L',
    char: 'L',
    set: 'upper',
    theme: 'lapin',
    strokes: [
      { d: 'M28 8 L28 92' }, // barre verticale, de haut en bas
      { d: 'M28 92 L76 92' }, // barre du bas, de gauche à droite
    ],
    word: { text: 'un lapin', word: 'lapin', picture: 'lapin' },
    sound: { label: 'lll', ipa: 'l', kind: 'hold' },
  },
  {
    id: 'M',
    char: 'M',
    set: 'upper',
    theme: 'moto',
    strokes: [
      { d: 'M16 8 L16 92' }, // barre gauche, de haut en bas
      { d: 'M16 8 L50 62 L84 8' }, // je descends au milieu, je remonte
      { d: 'M84 8 L84 92' }, // barre droite, de haut en bas
    ],
    word: { text: 'une moto', word: 'moto', picture: 'moto' },
    sound: { label: 'mmm', ipa: 'm', kind: 'hold' },
  },
  {
    id: 'N',
    char: 'N',
    set: 'upper',
    theme: 'neige',
    strokes: [
      { d: 'M20 8 L20 92' }, // barre gauche, de haut en bas
      { d: 'M20 8 L80 92' }, // la diagonale, d'en haut à gauche vers en bas à droite
      { d: 'M80 8 L80 92' }, // barre droite, de haut en bas
    ],
    word: { text: 'la neige', word: 'neige', picture: 'neige' },
    sound: { label: 'nnn', ipa: 'n', kind: 'hold' },
  },
  {
    id: 'O',
    char: 'O',
    set: 'upper',
    theme: 'otarie',
    strokes: [
      { d: 'M50 8 C27 8 13 28 13 50 C13 72 27 92 50 92 C73 92 87 72 87 50 C87 28 73 8 50 8' }, // d'en haut, je tourne vers la gauche et je reviens en haut
    ],
    word: { text: 'une otarie', word: 'otarie', picture: 'otarie' },
    sound: { label: 'o', ipa: 'ɔ', kind: 'vowel' }, // « otarie » commence par un o ouvert, le son courant du O
  },
  {
    id: 'P',
    char: 'P',
    set: 'upper',
    theme: 'papillon',
    strokes: [
      { d: 'M26 8 L26 92' }, // barre verticale, de haut en bas
      { d: 'M26 8 L52 8 C80 8 80 52 52 52 L26 52' }, // la boucle, du haut vers le milieu
    ],
    word: { text: 'un papillon', word: 'papillon', picture: 'papillon' },
    sound: { label: 'pe', ipa: 'pə', kind: 'short' },
  },
  {
    id: 'Q',
    char: 'Q',
    set: 'upper',
    theme: 'quilles',
    strokes: [
      { d: 'M50 8 C27 8 13 28 13 50 C13 72 27 92 50 92 C73 92 87 72 87 50 C87 28 73 8 50 8' }, // le rond, comme le O
      { d: 'M58 68 L84 94' }, // la petite queue, vers le bas à droite
    ],
    word: { text: 'des quilles', word: 'quilles', picture: 'quilles' },
    sound: { label: 'ke', ipa: 'kə', kind: 'short' },
  },
  {
    id: 'R',
    char: 'R',
    set: 'upper',
    theme: 'robot',
    strokes: [
      { d: 'M24 8 L24 92' }, // barre verticale, de haut en bas
      { d: 'M24 8 L50 8 C78 8 78 52 50 52 L24 52' }, // la boucle
      { d: 'M46 52 L80 92' }, // la jambe, vers le bas à droite
    ],
    word: { text: 'un robot', word: 'robot', picture: 'robot' },
    sound: { label: 'rrr', ipa: 'ʁ', kind: 'hold' },
  },
  {
    id: 'S',
    char: 'S',
    set: 'upper',
    theme: 'serpent',
    strokes: [
      { d: 'M78 20 C72 11 62 8 50 8 C34 8 22 16 22 29 C22 42 36 46 50 50 C66 54 80 58 80 72 C80 85 66 92 50 92 C38 92 27 88 21 79' }, // d'un seul geste, d'en haut à droite
    ],
    word: { text: 'un serpent', word: 'serpent', picture: 'serpent' },
    sound: { label: 'sss', ipa: 's', kind: 'hold' },
  },
  {
    id: 'T',
    char: 'T',
    set: 'upper',
    theme: 'train',
    strokes: [
      { d: 'M50 8 L50 92' }, // barre verticale, de haut en bas
      { d: 'M16 8 L84 8' }, // barre du haut, de gauche à droite
    ],
    word: { text: 'un train', word: 'train', picture: 'train' },
    sound: { label: 'te', ipa: 'tə', kind: 'short' },
  },
  {
    id: 'U',
    char: 'U',
    set: 'upper',
    theme: 'bonbons',
    strokes: [
      { d: 'M20 8 L20 62 C20 80 33 92 50 92 C67 92 80 80 80 62 L80 8' }, // d'un seul geste : je descends, je tourne, je remonte
    ],
    word: { text: 'une usine à bonbons', word: 'usine', picture: 'bonbons' },
    sound: { label: 'u', ipa: 'y', kind: 'vowel' },
  },
  {
    id: 'V',
    char: 'V',
    set: 'upper',
    theme: 'voiture',
    strokes: [
      { d: 'M14 8 L50 92 L86 8' }, // d'un seul geste : je descends, je remonte
    ],
    word: { text: 'une voiture', word: 'voiture', picture: 'voiture' },
    sound: { label: 'vvv', ipa: 'v', kind: 'hold' },
  },
  {
    id: 'W',
    char: 'W',
    set: 'upper',
    theme: 'wagonnet',
    strokes: [
      { d: 'M8 8 L29 92 L50 26 L71 92 L92 8' }, // d'un seul geste : je descends, je remonte, je descends, je remonte
    ],
    word: { text: 'un wagonnet', word: 'wagonnet', picture: 'wagonnet' },
    // « wagonnet » se prononce « vagonnet » : le W y fait « vvv » ; « oue » va dans altSound
    sound: { label: 'vvv', ipa: 'v', kind: 'hold' },
    altSound: { label: 'oue', ipa: 'w', kind: 'vowel' },
  },
  {
    id: 'X',
    char: 'X',
    set: 'upper',
    theme: 'xylophone',
    strokes: [
      { d: 'M18 8 L82 92' }, // d'en haut à gauche vers en bas à droite
      { d: 'M82 8 L18 92' }, // d'en haut à droite vers en bas à gauche
    ],
    word: { text: 'un xylophone', word: 'xylophone', picture: 'xylophone' },
    sound: { label: 'kss', ipa: 'ks', kind: 'short' },
  },
  {
    id: 'Y',
    char: 'Y',
    set: 'upper',
    theme: 'yoyo',
    strokes: [
      { d: 'M18 8 L50 50' }, // le bras gauche, jusqu'au milieu
      { d: 'M82 8 L50 50 L50 92' }, // le bras droit puis la jambe, d'un seul geste
    ],
    word: { text: 'un yoyo', word: 'yoyo', picture: 'yoyo', sayAs: '[[ jojo ]]' },
    // « yoyo » commence par « y » (/j/, comme dans « yaourt »), le son courant « i » va dans altSound
    sound: { label: 'yyy', ipa: 'j', kind: 'hold' },
    altSound: { label: 'i', ipa: 'i', kind: 'vowel' },
  },
  {
    id: 'Z',
    char: 'Z',
    set: 'upper',
    theme: 'zebre',
    strokes: [
      { d: 'M18 8 L82 8 L18 92 L82 92' }, // d'un seul geste : en haut, la diagonale, en bas
    ],
    word: { text: 'un zèbre', word: 'zèbre', picture: 'zebre' },
    sound: { label: 'zzz', ipa: 'z', kind: 'hold' },
  },
];

/** The full alphabet shown on the home screen; letters without data are shown but locked for now. */
export const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

export const glyphById = (id: string) => GLYPHS.find((g) => g.id === id);
