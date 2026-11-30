/** One collection's grid: a tile per item, with a star on the ones already traced. */
import { COLLECTIONS, itemById, type CollectionId } from '../collections';
import { getDone } from '../storage';
import { ICONS, iconButton } from '../ui/icons';
import { isMuted, setMuted } from '../audio';
import { go } from '../router';
import { glyphIcon, slotColor } from './tiles';

export function gridScreen(root: HTMLElement, id: CollectionId) {
  const col = COLLECTIONS[id] ?? COLLECTIONS.lettres;
  const screen = document.createElement('div');
  screen.className = `screen home-screen grid-screen grid-${col.id}`;
  const done = new Set(getDone(col.id));

  const head = document.createElement('div');
  head.className = 'home-head';
  const home = iconButton('home', '', 'Accueil');
  home.onclick = () => go({ name: 'home' });
  const spacer = document.createElement('div');
  spacer.className = 'spacer';
  const sound = iconButton(isMuted() ? 'soundOff' : 'soundOn', 'small', 'Son');
  sound.onclick = () => {
    setMuted(!isMuted());
    sound.innerHTML = ICONS[isMuted() ? 'soundOff' : 'soundOn'];
  };
  head.append(home, spacer, sound);
  screen.appendChild(head);

  const grid = document.createElement('div');
  grid.className = 'grid';
  col.slots.forEach((slot, i) => {
    const b = document.createElement('button');
    const available = !!itemById(slot);
    b.className = `tile${available ? '' : ' locked'}`;
    b.style.setProperty('--c', slotColor(i));
    b.style.animationDelay = `${i * 18}ms`;
    b.setAttribute('aria-label', itemById(slot)?.char ?? slot);
    b.innerHTML = available ? glyphIcon(slot) : `<span class="tile-char">${slot}</span>`;
    if (done.has(slot)) b.insertAdjacentHTML('beforeend', `<span class="badge">${ICONS.star}</span>`);
    if (available) b.onclick = () => go({ name: 'trace', id: slot }, { transition: true });
    grid.appendChild(b);
  });
  if (!col.slots.length) grid.insertAdjacentHTML('beforeend', `<div class="grid-soon">${ICONS.lock}</div>`);
  screen.appendChild(grid);
  root.appendChild(screen);
  return () => screen.remove();
}
