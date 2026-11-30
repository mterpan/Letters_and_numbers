/**
 * Screen between two letters (after the reward): the letter, an illustration of its theme and,
 * depending on the age mode (src/modes.ts), the written word. The letter's SOUND is played from
 * the parent's recordings (src/recording), with the letter pulsing in time with it.
 *
 * Taps: the letter replays its sound, the picture replays "mmm… moto", the button replays the
 * whole introduction.
 */
import { LETTERS } from '../letters';
import { neighbour } from '../collections';
import { getTheme } from '../themes';
import type { ThemeCtx } from '../themes/types';
import { s } from '../fx/svg';
import { iconButton, ICONS } from '../ui/icons';
import { sfx, isMuted, setMuted, type Playing } from '../audio';
import { say } from '../speech';
import { go } from '../router';
import { glyphIcon, tileColor } from './tiles';
import { customPicture } from './pictures';
import { getMode, type Step } from '../modes';
import { playClip } from '../recording/play';
import { clipKey, listKeys } from '../recording/store';

const wait = (sec: number) => new Promise<void>((r) => setTimeout(r, sec * 1000));

export function wordScreen(root: HTMLElement, id: string) {
  const glyph = LETTERS.find((g) => g.id === id) ?? LETTERS[0];
  const mode = getMode();
  const color = tileColor(glyph.id);
  const screen = document.createElement('div');
  screen.className = `screen word-screen mode-${mode.id}`;
  screen.style.setProperty('--c', color);

  // top bar
  const bar = document.createElement('div');
  bar.className = 'topbar';
  const bHome = iconButton('home', '', 'Accueil');
  const spacer = document.createElement('div');
  spacer.className = 'spacer';
  const bSound = iconButton(isMuted() ? 'soundOff' : 'soundOn', 'small', 'Son');
  bar.append(bHome, spacer, bSound);

  // illustration: custom side view, or the theme's own character, enlarged
  const pic = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  pic.setAttribute('viewBox', '-30 -30 60 60');
  pic.classList.add('word-pic');
  pic.appendChild(s('circle', { r: 27, fill: 'rgba(255,255,255,0.75)' }));
  const art =
    customPicture(getTheme(glyph.theme).id) ??
    (() => {
      const g = s('g');
      g.appendChild(getTheme(glyph.theme).demoActor({} as ThemeCtx));
      return g;
    })();
  const fitter = s('g');
  fitter.appendChild(art);
  const wiggle = s('g', { class: 'word-art' });
  wiggle.appendChild(fitter);
  pic.appendChild(wiggle);

  // the letter: the traced capital, or capital + small letter side by side (big kids)
  const letter = document.createElement('div');
  letter.className = `word-letter${mode.letterPair ? ' pair' : ''}`;
  if (mode.letterPair) letter.innerHTML = `<span>${glyph.char}</span><span>${glyph.char.toLowerCase()}</span>`;
  else letter.innerHTML = glyphIcon(glyph.id, color, 14);

  const card = document.createElement('div');
  card.className = 'word-card';
  card.append(letter, pic);

  // the written word (lowercase print letters), its initial highlighted
  let initial: HTMLElement | null = null;
  let wordEl: HTMLElement | null = null;
  if (mode.word === 'lower') {
    const chars = [...glyph.word.word.toLowerCase()];
    wordEl = document.createElement('div');
    wordEl.className = 'word-text';
    wordEl.style.fontSize = `min(${Math.min(13, 110 / chars.length).toFixed(1)}vw, ${Math.min(96, 760 / chars.length).toFixed(0)}px)`;
    wordEl.innerHTML = chars
      .map((ch, i) => `<span class="${i === 0 ? 'initial' : ''}" style="animation-delay:${(0.35 + i * 0.05).toFixed(2)}s">${ch}</span>`)
      .join('');
    initial = wordEl.querySelector('.initial');
    card.append(wordEl);
  }

  const bSay = iconButton('soundOn', 'say-btn', 'Écouter');
  const bNext = iconButton('bigNext', 'big-next', 'Suivant');
  screen.append(bar, card, bSay, bNext);
  root.appendChild(screen);
  // fit any illustration nicely inside the circle
  try {
    const bb = (art as SVGGraphicsElement).getBBox();
    const k = 38 / Math.max(bb.width, bb.height, 1);
    fitter.setAttribute('transform', `scale(${k.toFixed(3)}) translate(${(-(bb.x + bb.width / 2)).toFixed(2)} ${(-(bb.y + bb.height / 2)).toFixed(2)})`);
  } catch {
    /* getBBox unavailable: keep natural size */
  }

  // --- sound + animation ---------------------------------------------------------------------
  let available = new Set<string>();
  const has = (k: 'son' | 'mot' | 'phrase') => available.has(clipKey(glyph.id, k));
  let run = 0; // each new sequence cancels the previous one
  let current: Playing | null = null;
  let alive = true;

  const pulseLetter = (dur: number) => {
    const d = Math.max(0.35, dur) * 1000;
    letter.animate(
      [
        { transform: 'scale(1)', boxShadow: '0 5px 0 rgba(61,58,92,0.12)' },
        { transform: 'scale(1.22)', boxShadow: `0 0 0 10px color-mix(in srgb, ${color} 45%, transparent)`, offset: 0.18 },
        { transform: 'scale(1.16)', boxShadow: `0 0 0 14px color-mix(in srgb, ${color} 30%, transparent)`, offset: 0.8 },
        { transform: 'scale(1)', boxShadow: '0 5px 0 rgba(61,58,92,0.12)' },
      ],
      { duration: d, easing: 'ease-out' },
    );
    if (mode.lightInitial && initial) {
      initial.classList.add('lit');
      window.setTimeout(() => initial?.classList.remove('lit'), d);
    }
  };
  const moveWord = () => {
    wiggle.animate(
      [{ transform: 'rotate(0) scale(1)' }, { transform: 'rotate(-6deg) scale(1.08)' }, { transform: 'rotate(5deg) scale(1.05)' }, { transform: 'rotate(0) scale(1)' }],
      { duration: 600, easing: 'ease-out' },
    );
    wordEl?.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.08)' }, { transform: 'scale(1)' }], { duration: 500, easing: 'ease-out' });
  };

  /** play one clip and wait for its end; false if the sequence was cancelled meanwhile */
  const clip = async (k: 'son' | 'mot' | 'phrase', token: number, onStart: (dur: number) => void) => {
    if (token !== run || !alive) return false;
    const p = await playClip(clipKey(glyph.id, k));
    if (token !== run || !alive) {
      p?.stop();
      return false;
    }
    if (!p) return true;
    current = p;
    onStart(p.duration);
    await p.done;
    return token === run && alive;
  };

  const playSon = (t: number) => clip('son', t, pulseLetter);
  const playMot = async (t: number) => {
    if (has('mot')) return clip('mot', t, moveWord);
    // no recording of the word: the device voice says it (always last in a sequence)
    if (t !== run || !alive) return false;
    say(glyph.word.word);
    moveWord();
    return true;
  };

  const step = async (st: Step, t: number): Promise<boolean> => {
    if ('pause' in st) {
      if (!has('son')) return true; // pauses only separate sounds
      await wait(st.pause);
      return t === run && alive;
    }
    if (st.play === 'son') return has('son') ? playSon(t) : true;
    if (st.play === 'sonMot') {
      if (has('son')) {
        if (!(await playSon(t))) return false;
        await wait(0.35);
      }
      return playMot(t);
    }
    // phrase
    if (has('phrase')) {
      return clip('phrase', t, (dur) => {
        pulseLetter(Math.min(dur * 0.45, 1.6));
        window.setTimeout(moveWord, dur * 650);
      });
    }
    return step({ play: 'sonMot' }, t);
  };

  const sequence = async (steps: Step[]) => {
    const t = ++run;
    current?.stop();
    current = null;
    available = await listKeys();
    for (const st of steps) if (!(await step(st, t))) return;
  };

  // chime first, then the sounds once it is over
  sfx.chime();
  const timer = window.setTimeout(() => void sequence(mode.intro), 750);

  const next = neighbour(glyph.id, 1);
  bHome.onclick = () => go({ name: 'grid', collection: 'lettres' });
  bSay.onclick = () => void sequence(mode.intro);
  letter.addEventListener('pointerdown', () => void sequence([{ play: 'son' }]));
  pic.addEventListener('pointerdown', () => void sequence([{ play: 'sonMot' }]));
  wordEl?.addEventListener('pointerdown', () => {
    const t = ++run;
    current?.stop();
    void listKeys().then((k) => {
      available = k;
      void playMot(t);
    });
  });
  bNext.onclick = () => go({ name: 'trace', id: next.id }, { transition: true });
  bSound.onclick = () => {
    setMuted(!isMuted());
    bSound.innerHTML = ICONS[isMuted() ? 'soundOff' : 'soundOn'];
  };

  return () => {
    alive = false;
    run++;
    current?.stop();
    clearTimeout(timer);
    try {
      if (speechSynthesis.speaking || speechSynthesis.pending) speechSynthesis.cancel();
    } catch {
      /* ignore */
    }
    screen.remove();
  };
}
