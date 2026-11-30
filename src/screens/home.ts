import { ALPHABET, glyphById } from '../letters';
import { getDone } from '../storage';
import { ICONS, iconButton } from '../ui/icons';
import { isMuted, setMuted } from '../audio';
import { go } from '../router';

const TILE_COLORS = ['#ff8787', '#ffa94d', '#ffd43b', '#69db7c', '#38d9a9', '#4dabf7', '#9775fa', '#f783ac'];

/** Colour of a letter's tile (also used for its word screen and transition). */
export const tileColor = (ch: string) => TILE_COLORS[Math.max(0, ALPHABET.indexOf(ch)) % TILE_COLORS.length];

/** Small SVG of a glyph's strokes, so menu letters have exactly the traced shape. */
export function glyphIcon(id: string, color = '#ffffff', width = 13): string {
  const g = glyphById(id);
  if (!g) return '';
  const paths = g.strokes.map((s) => `<path d="${s.d}"/>`).join('');
  return `<svg viewBox="-6 -6 112 112" aria-hidden="true"><g fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round">${paths}</g></svg>`;
}

export function homeScreen(root: HTMLElement) {
  const screen = document.createElement('div');
  screen.className = 'screen home-screen';
  const done = new Set(getDone());

  const head = document.createElement('div');
  head.className = 'home-head';
  const sound = iconButton(isMuted() ? 'soundOff' : 'soundOn', 'small', 'Son');
  sound.onclick = () => {
    setMuted(!isMuted());
    sound.innerHTML = ICONS[isMuted() ? 'soundOff' : 'soundOn'];
  };
  // hidden parents' zone: long press (2 s) on the faint gear
  const parents = document.createElement('button');
  parents.className = 'parents-btn';
  parents.setAttribute('aria-label', 'Espace parents (appui long)');
  parents.innerHTML = `${ICONS.gear}<svg class="ring" viewBox="0 0 40 40"><circle cx="20" cy="20" r="17"/></svg>`;
  let timer = 0;
  const cancel = () => {
    clearTimeout(timer);
    parents.classList.remove('pressing');
  };
  parents.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    parents.classList.add('pressing');
    timer = window.setTimeout(() => {
      cancel();
      go({ name: 'parents' });
    }, 2000);
  });
  parents.addEventListener('pointerup', cancel);
  parents.addEventListener('pointerleave', cancel);
  parents.addEventListener('pointercancel', cancel);
  head.append(sound, parents);
  screen.appendChild(head);

  const grid = document.createElement('div');
  grid.className = 'grid';
  ALPHABET.forEach((ch, i) => {
    const b = document.createElement('button');
    const available = !!glyphById(ch);
    b.className = `tile${available ? '' : ' locked'}`;
    b.style.setProperty('--c', TILE_COLORS[i % TILE_COLORS.length]);
    b.style.animationDelay = `${i * 18}ms`;
    b.setAttribute('aria-label', ch);
    b.innerHTML = available ? glyphIcon(ch) : `<span class="tile-char">${ch}</span>`;
    if (done.has(ch)) b.insertAdjacentHTML('beforeend', `<span class="badge">${ICONS.star}</span>`);
    if (available) b.onclick = () => go({ name: 'trace', id: ch }, { transition: true });
    grid.appendChild(b);
  });
  screen.appendChild(grid);
  root.appendChild(screen);
  return () => screen.remove();
}
