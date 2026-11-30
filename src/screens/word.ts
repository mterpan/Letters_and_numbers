/**
 * Word screen (after the reward): the letter, an illustration of its theme and the word written in
 * capitals (Andika), with the initial letter in colour. The word is read aloud in French.
 */
import { GLYPHS, glyphById } from '../letters';
import { getTheme } from '../themes';
import type { ThemeCtx } from '../themes/types';
import { s } from '../fx/svg';
import { iconButton, ICONS } from '../ui/icons';
import { sfx, isMuted, setMuted } from '../audio';
import { say } from '../speech';
import { go } from '../router';
import { glyphIcon, tileColor } from './home';
import { customPicture } from './pictures';

export function wordScreen(root: HTMLElement, id: string) {
  const glyph = glyphById(id) ?? GLYPHS[0];
  const color = tileColor(glyph.char);
  const screen = document.createElement('div');
  screen.className = 'screen word-screen';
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
  const art = customPicture(getTheme(glyph.theme).id) ?? (() => {
    const g = s('g');
    g.appendChild(getTheme(glyph.theme).demoActor({} as ThemeCtx));
    return g;
  })();
  const fitter = s('g');
  fitter.appendChild(art);
  const wiggle = s('g', { class: 'word-art' });
  wiggle.appendChild(fitter);
  pic.appendChild(wiggle);

  // word with the initial letter highlighted; letters appear one after another
  const { text, word } = glyph.word;
  const at = text.toLowerCase().indexOf(word.toLowerCase());
  // written in capitals, like the letters the child traces
  const chars = [...text.toUpperCase()];
  const wordEl = document.createElement('div');
  wordEl.className = 'word-text';
  // long phrases ("une usine à bonbons") get a smaller size so they fit on one line
  wordEl.style.fontSize = `min(${Math.min(10, 130 / chars.length).toFixed(1)}vw, ${Math.min(76, 880 / chars.length).toFixed(0)}px)`;
  wordEl.innerHTML = chars
    .map((ch, i) => `<span class="${i === at ? 'initial' : ''}" style="animation-delay:${(0.35 + i * 0.05).toFixed(2)}s">${ch === ' ' ? '&nbsp;' : ch}</span>`)
    .join('');

  const letter = document.createElement('div');
  letter.className = 'word-letter';
  letter.innerHTML = glyphIcon(glyph.id, color, 14);

  const card = document.createElement('div');
  card.className = 'word-card';
  card.append(letter, pic, wordEl);

  const bSay = iconButton('soundOn', 'say-btn', 'Écouter le mot');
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

  const speak = () => {
    say(text);
    wiggle.animate([{ transform: 'rotate(0) scale(1)' }, { transform: 'rotate(-6deg) scale(1.08)' }, { transform: 'rotate(5deg) scale(1.05)' }, { transform: 'rotate(0) scale(1)' }], { duration: 600, easing: 'ease-out' });
  };
  // chime first, then the voice once it is over (they would cut each other on iOS)
  sfx.chime();
  const timer = window.setTimeout(speak, 750);

  const idx = GLYPHS.indexOf(glyph);
  const next = GLYPHS[(idx + 1) % GLYPHS.length];
  bHome.onclick = () => go({ name: 'home' });
  bSay.onclick = speak;
  pic.addEventListener('pointerdown', speak);
  wordEl.addEventListener('pointerdown', speak);
  bNext.onclick = () => go({ name: 'trace', id: next.id }, { transition: true });
  bSound.onclick = () => {
    setMuted(!isMuted());
    bSound.innerHTML = ICONS[isMuted() ? 'soundOff' : 'soundOn'];
  };

  return () => {
    clearTimeout(timer);
    try {
      if (speechSynthesis.speaking || speechSynthesis.pending) speechSynthesis.cancel();
    } catch {
      /* ignore */
    }
    screen.remove();
  };
}
