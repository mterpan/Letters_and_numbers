/** What the parent is asked to say for each clip, with a tip adapted to the kind of sound. */
import type { GlyphDef, LetterSound } from '../letters';
import type { ClipKind } from './store';

export interface Prompt {
  kind: ClipKind;
  title: string;
  /** what to say, shown big */
  say: string;
  tip: string;
  optional: boolean;
  maxSeconds: number;
}

const q = (s: string) => `« ${s} »`;

function soundTip(g: GlyphDef, s: LetterSound): string {
  const w = g.word.word;
  switch (s.kind) {
    case 'hold':
      return `Tenez le son environ une seconde, sans voyelle avant ni après : ${q(s.label)}, pas le nom de la lettre. C’est le son du début de « ${w} ».`;
    case 'short':
      return `Un son bref, avec le plus petit « e » possible : ${q(s.label)}, pas le nom de la lettre. C’est le son du début de « ${w} ».`;
    case 'vowel':
      return `Dites la voyelle nettement, environ une demi-seconde, comme au début de « ${w} ».`;
    case 'breath':
      return `Le H ne fait pas de bruit : soufflez doucement « hhh », comme pour faire de la buée sur une vitre.`;
  }
}

function sentence(g: GlyphDef): string {
  const w = g.word.word;
  if (g.sound.kind === 'breath') return `La lettre ${g.char} ne fait pas de bruit, comme dans ${w}.`;
  const alt = g.altSound ? ` et aussi ${q(g.altSound.label)}` : '';
  return `La lettre ${g.char} fait ${q(g.sound.label)}${alt}, comme dans ${w}.`;
}

export function promptsFor(g: GlyphDef): Prompt[] {
  return [
    {
      kind: 'son',
      title: 'Le son',
      say: g.sound.kind === 'breath' ? '« hhh » (un souffle)' : q(g.sound.label),
      tip: soundTip(g, g.sound),
      optional: false,
      maxSeconds: 5,
    },
    {
      kind: 'mot',
      title: 'Le mot',
      say: q(g.word.word),
      tip: 'Facultatif. Sans enregistrement, c’est la voix de l’appareil qui dit le mot.',
      optional: true,
      maxSeconds: 5,
    },
    {
      kind: 'phrase',
      title: 'La phrase (mode Grand)',
      say: sentence(g),
      tip: 'Facultatif, pour le mode Grand. Sans enregistrement, l’app enchaîne le son et le mot.',
      optional: true,
      maxSeconds: 9,
    },
  ];
}
