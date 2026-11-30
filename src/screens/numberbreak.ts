/**
 * Screen between two digits, following the age mode (src/modes.ts):
 *  Petit : the digit and its collection of things; the voice counts them. No text.
 *  Moyen : + the hand showing as many fingers (thumb first, as French children count).
 *  Grand : + the number word written ("trois").
 * Tapping the things counts again; tapping the digit says it.
 */
import { itemById, neighbour, COLLECTIONS } from '../collections';
import { iconButton, ICONS } from '../ui/icons';
import { sfx, isMuted, setMuted } from '../audio';
import { go } from '../router';
import { glyphIcon, tileColor } from './tiles';
import { getMode } from '../modes';
import { countable, sayNumber } from '../count';
import { NUMBER_WORDS } from '../numbers';
import { s } from '../fx/svg';

/** One hand with `n` fingers up (0–5), thumb first. */
function hand(n: number, mirror = false): string {
  const g = s('g', { transform: mirror ? 'scale(-1 1)' : '' });
  const skin = '#f6c49b';
  const line = '#d9956b';
  // fingers: thumb, index, middle, ring, little
  const fingers = [
    { x: -9, y: 2, a: -50, len: 9 },
    { x: -4.6, y: -6, a: -8, len: 13 },
    { x: 0, y: -7, a: 0, len: 14 },
    { x: 4.4, y: -6, a: 8, len: 13 },
    { x: 8.2, y: -4, a: 16, len: 10 },
  ];
  fingers.forEach((f, i) => {
    const up = i < n;
    const len = up ? f.len : 3.4;
    g.appendChild(s('rect', { x: -2, y: -len, width: 4, height: len + 2, rx: 2, fill: skin, stroke: line, 'stroke-width': 0.5, transform: `translate(${f.x} ${f.y}) rotate(${f.a})` }));
  });
  g.appendChild(s('rect', { x: -10, y: -7, width: 20, height: 18, rx: 7, fill: skin, stroke: line, 'stroke-width': 0.5 }));
  g.appendChild(s('rect', { x: -7, y: 10, width: 14, height: 6, rx: 2, fill: '#74c0fc' }));
  return `<svg viewBox="-16 -24 32 42" aria-hidden="true">${g.outerHTML}</svg>`;
}

export function numberBreakScreen(root: HTMLElement, id: string) {
  const item = itemById(id) ?? COLLECTIONS.chiffres.items[0];
  const n = item.value ?? 0;
  const mode = getMode();
  const color = tileColor(item.id);
  const screen = document.createElement('div');
  screen.className = `screen word-screen number-screen mode-${mode.id}`;
  screen.style.setProperty('--c', color);

  const bar = document.createElement('div');
  bar.className = 'topbar';
  const bHome = iconButton('home', '', 'Accueil');
  const spacer = document.createElement('div');
  spacer.className = 'spacer';
  const bSound = iconButton(isMuted() ? 'soundOff' : 'soundOn', 'small', 'Son');
  bar.append(bHome, spacer, bSound);

  const card = document.createElement('div');
  card.className = 'number-card';
  const digit = document.createElement('div');
  digit.className = 'number-digit';
  digit.innerHTML = glyphIcon(item.id, color, 14);
  card.appendChild(digit);

  // the collection, in neat rows (dice-like groups of up to five)
  const things = document.createElement('div');
  things.className = 'number-things';
  const els: HTMLElement[] = [];
  if (n === 0) {
    things.innerHTML = '<div class="number-empty"></div>';
  } else {
    for (let k = 0; k < n; k++) {
      const el = document.createElement('div');
      el.className = 'number-thing';
      el.style.animationDelay = `${0.3 + k * 0.08}s`;
      el.innerHTML = `<svg viewBox="-6 -6 12 12" aria-hidden="true">${countable(item.theme, k).outerHTML}</svg>`;
      things.appendChild(el);
      els.push(el);
    }
    if (n > 5) things.classList.add('two-rows');
  }
  card.appendChild(things);

  if (mode.id !== 'petit') {
    const hands = document.createElement('div');
    hands.className = 'number-hands';
    hands.innerHTML = n <= 5 ? hand(n) : hand(5) + hand(n - 5, true);
    card.appendChild(hands);
  }
  if (mode.id === 'grand') {
    const word = document.createElement('div');
    word.className = 'word-text number-word';
    word.textContent = NUMBER_WORDS[n];
    card.appendChild(word);
  }

  const bSay = iconButton('soundOn', 'say-btn', 'Compter');
  const bNext = iconButton('bigNext', 'big-next', 'Suivant');
  screen.append(bar, card, bSay, bNext);
  root.appendChild(screen);

  let run = 0;
  const count = () => {
    const token = ++run;
    if (n === 0) {
      digit.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.15)' }, { transform: 'scale(1)' }], { duration: 500 });
      void sayNumber(0, true);
      return;
    }
    els.forEach((el, k) =>
      setTimeout(() => {
        if (token !== run) return;
        el.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.35) rotate(-8deg)' }, { transform: 'scale(1)' }], { duration: 450, easing: 'ease-out' });
        el.classList.add('counted');
        sfx.xylo(k);
        void sayNumber(k + 1, k === n - 1);
        if (k === n - 1) setTimeout(() => digit.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.18)' }, { transform: 'scale(1)' }], { duration: 600, easing: 'ease-out' }), 300);
      }, k * 1000),
    );
  };
  sfx.chime();
  const timer = window.setTimeout(count, 900);

  bHome.onclick = () => go({ name: 'grid', collection: 'chiffres' });
  bNext.onclick = () => go({ name: 'trace', id: neighbour(item.id, 1).id }, { transition: true });
  bSay.onclick = count;
  things.addEventListener('pointerdown', count);
  digit.addEventListener('pointerdown', () => {
    run++;
    digit.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.15)' }, { transform: 'scale(1)' }], { duration: 500 });
    void sayNumber(n, true);
  });
  bSound.onclick = () => {
    setMuted(!isMuted());
    bSound.innerHTML = ICONS[isMuted() ? 'soundOff' : 'soundOn'];
  };

  return () => {
    run++;
    clearTimeout(timer);
    try {
      if (speechSynthesis.speaking || speechSynthesis.pending) speechSynthesis.cancel();
    } catch {
      /* ignore */
    }
    screen.remove();
  };
}
