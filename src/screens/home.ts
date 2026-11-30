/**
 * Home: three big illustrated, animated tiles, no text needed: Shapes (a wave with a boat),
 * Letters (an A drawing itself), Digits (a 3 drawing itself, then three balls counting).
 * Shapes come first: in maternelle, pre-writing comes before writing.
 */
import { COLLECTIONS, COLLECTION_ORDER, type CollectionId } from '../collections';
import { LETTERS } from '../letters';
import { getDone } from '../storage';
import { ICONS, iconButton } from '../ui/icons';
import { isMuted, setMuted } from '../audio';
import { go } from '../router';

export { glyphIcon, tileColor } from './tiles';

const CYCLE = 4.2; // seconds, every tile loops on the same rhythm

/** Inline keyframes that draw stroke i of n in turn, hold, then fade, in one shared cycle. */
function drawKeyframes(name: string, i: number, n: number) {
  const span = 50 / n; // the drawing part takes the first half of the cycle
  const a = (i * span).toFixed(1);
  const b = ((i + 1) * span).toFixed(1);
  return `@keyframes ${name}{0%,${a}%{stroke-dashoffset:1;opacity:1}${b}%,86%{stroke-dashoffset:0;opacity:1}96%,100%{stroke-dashoffset:0;opacity:0}}`;
}

function drawn(paths: string[], key: string, width: number, color = '#fff') {
  const css = paths.map((_, i) => drawKeyframes(`${key}${i}`, i, paths.length)).join('');
  const shadow = paths.map((d) => `<path d="${d}" stroke="rgba(0,0,0,0.12)" stroke-width="${width}" transform="translate(1.2 2)" pathLength="1" class="draw" style="animation-name:${key}${paths.indexOf(d)}"/>`).join('');
  const strokes = paths.map((d, i) => `<path d="${d}" stroke="${color}" stroke-width="${width}" pathLength="1" class="draw" style="animation-name:${key}${i}"/>`).join('');
  return `<style>${css}</style><g fill="none" stroke-linecap="round" stroke-linejoin="round">${shadow}${strokes}</g>`;
}

const ART: Record<CollectionId, () => string> = {
  // sea waves drawing themselves, a little boat rocking on them, a fish jumping
  formes: () => `
    <rect x="-200" y="-50" width="500" height="200" fill="#74c0fc"/>
    <circle cx="88" cy="16" r="8" fill="#ffe066"/>
    <path d="M-200 74 ${Array.from({ length: 20 }, (_, i) => `Q${-187.5 + i * 25} 68 ${-175 + i * 25} 74`).join(' ')} V150 H-200Z" fill="#4dabf7"/>
    <path d="M-200 86 ${Array.from({ length: 20 }, (_, i) => `Q${-187.5 + i * 25} 81 ${-175 + i * 25} 86`).join(' ')} V150 H-200Z" fill="#339af0"/>
    ${drawn(['M12 56 Q24 38 36 56 T60 56 T84 56'], 'hw', 7)}
    <g class="home-boat"><path d="M-9 0 H9 L6 5 H-6Z" fill="#ff6b6b"/><path d="M0 -1 V-15 L9 -3Z" fill="#fff"/><path d="M0 -1 V-15" stroke="#5c3d2e" stroke-width="1.2"/></g>
    <g class="home-fish"><path d="M0 0 Q5 -4 10 0 Q5 4 0 0Z M10 0 L14 -3 L14 3Z" fill="#ffd43b"/></g>`,
  // the traced capital A, stroke by stroke
  lettres: () => `
    <rect x="-200" y="-50" width="500" height="200" fill="#ffa94d"/>
    <circle cx="-20" cy="20" r="12" fill="#ffd8a8" opacity="0.6"/><circle cx="125" cy="75" r="16" fill="#ffd8a8" opacity="0.45"/>
    <g transform="translate(12 10) scale(0.76)">${drawn(LETTERS[0].strokes.map((s) => s.d), 'ha', 13)}</g>
    <g class="home-spark"><path d="M0 -4 L1 -1 L4 0 L1 1 L0 4 L-1 1 L-4 0 L-1 -1Z" fill="#fff"/></g>`,
  // a 3 drawing itself, then three balls popping in one after another: one, two, three!
  chiffres: () => `
    <rect x="-200" y="-50" width="500" height="200" fill="#9775fa"/>
    <g transform="translate(-6 12) scale(0.72)">${drawn(['M26 20 C34 6 72 6 72 28 C72 44 56 50 44 50 C58 50 76 56 76 72 C76 96 34 98 24 82'], 'h3', 13)}</g>
    <style>${[0, 1, 2].map((i) => `@keyframes hc${i}{0%,${52 + i * 9}%{opacity:0;transform:scale(0)}${58 + i * 9}%,86%{opacity:1;transform:scale(1)}96%,100%{opacity:0;transform:scale(0)}}`).join('')}</style>
    ${[0, 1, 2].map((i) => `<circle class="home-count" cx="${76 + (i % 2) * 13}" cy="${32 + i * 18}" r="7" fill="${['#ffd43b', '#ff8787', '#69db7c'][i]}" stroke="#fff" stroke-width="1.6" style="animation-name:hc${i}"/>`).join('')}`,
};

export function homeScreen(root: HTMLElement) {
  const screen = document.createElement('div');
  screen.className = 'screen home-screen choice-screen';
  screen.style.setProperty('--cycle', `${CYCLE}s`);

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

  const tiles = document.createElement('div');
  tiles.className = 'choice-tiles';
  COLLECTION_ORDER.forEach((id, i) => {
    const col = COLLECTIONS[id];
    const b = document.createElement('button');
    b.className = `choice-tile choice-${id}`;
    b.style.animationDelay = `${i * 90}ms`;
    b.setAttribute('aria-label', col.label);
    b.innerHTML = `<svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid meet" aria-hidden="true">${ART[id]()}</svg>`;
    const stars = getDone(id).filter((x) => col.items.some((it) => it.id === x)).length;
    if (stars) b.insertAdjacentHTML('beforeend', `<span class="choice-stars">${ICONS.star}<b>${stars}</b></span>`);
    b.onclick = () => go({ name: 'grid', collection: id });
    tiles.appendChild(b);
  });
  screen.appendChild(tiles);
  root.appendChild(screen);
  return () => screen.remove();
}
