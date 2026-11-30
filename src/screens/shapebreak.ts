/**
 * Screen between two shapes: no word to learn. The shape's scene plays again, small, in a card
 * (the real theme: decor, transformation and reward, as in the parents' demo), with a playful
 * sound tied to the theme. In the "Grand" age mode the shape's name is also said ("des vagues").
 */
import { itemById, neighbour, COLLECTIONS } from '../collections';
import { getTheme } from '../themes';
import type { ThemeCtx } from '../themes/types';
import type { ThemeId } from '../themes/types';
import { Stage } from '../stage';
import { Scope, rng } from '../fx/anim';
import { samplePath } from '../engine/geometry';
import { buildTraceLoop } from '../engine/routes';
import { iconButton, ICONS } from '../ui/icons';
import { sfx, isMuted, setMuted } from '../audio';
import { say } from '../speech';
import { go } from '../router';
import { glyphIcon, tileColor } from './tiles';
import { getMode } from '../modes';
import { playClip } from '../recording/play';
import { clipKey } from '../recording/store';

/** the playful sound of each scene ("splash", "vroum"…) */
const BREAK_SOUND: Partial<Record<ThemeId, () => void>> = {
  pluie: () => sfx.splash(0.8),
  voiture: () => sfx.honk(),
  toboggan: () => (sfx.whoosh(), setTimeout(() => sfx.squeak(1.4), 250)),
  mare: () => sfx.croak(),
  guirlandes: () => [0, 1, 2, 4].forEach((n, i) => setTimeout(() => sfx.xylo(n), i * 140)),
  mer: () => sfx.splash(1),
  montagnes: () => sfx.bleat(),
  chateau: () => sfx.trumpet(),
  soleil: () => sfx.sparkle(),
  looping: () => sfx.propeller(1.4),
  coquille: () => sfx.slurp(),
  maison: () => sfx.knock(),
  pizza: () => sfx.munch(),
};

function hash(str: string) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** Run an item's whole scene in a small stage (decor → transformation → reward), no tracing. */
export function miniScene(parent: HTMLElement, id: string): () => void {
  const item = itemById(id) ?? COLLECTIONS.formes.items[0];
  const theme = getTheme(item.theme);
  const stage = new Stage(parent);
  const scope = new Scope();
  const strokes = item.strokes.map((st) => samplePath(st.d));
  const ctx: ThemeCtx = { stage, glyph: item, strokes, loop: buildTraceLoop(strokes), scope, rand: rng(hash(item.id)), demo: true };
  // a little more room around the item than when tracing, so the scene breathes in the card
  const pts = strokes.flatMap((p) => p.pts);
  const xs = pts.map((q) => q.x);
  const ys = pts.map((q) => q.y);
  stage.setFit([...pts, { x: Math.min(...xs) - 10, y: Math.min(...ys) - 16 }, { x: Math.max(...xs) + 10, y: Math.max(...ys) + 10 }]);
  theme.decor(ctx);
  // taps on the little scene work as in the real one
  let reward: ReturnType<typeof theme.reward> | null = null;
  const onDown = (e: PointerEvent) => {
    const p = stage.toGlyph(e);
    if (reward?.tap(p)) return;
    for (const t of stage.tappables) if (Math.hypot(t.x - p.x, t.y - p.y) < t.r) return t.tap();
  };
  stage.el.addEventListener('pointerdown', onDown);
  void (async () => {
    await scope.wait(0.3);
    if (scope.dead) return;
    await theme.transform(ctx);
    if (scope.dead) return;
    reward = theme.reward(ctx);
  })();
  return () => {
    stage.el.removeEventListener('pointerdown', onDown);
    scope.dispose();
    stage.dispose();
  };
}

export function shapeBreakScreen(root: HTMLElement, id: string) {
  const item = itemById(id) ?? COLLECTIONS.formes.items[0];
  const mode = getMode();
  const color = tileColor(item.id);
  const screen = document.createElement('div');
  screen.className = 'screen word-screen break-screen';
  screen.style.setProperty('--c', color);

  const bar = document.createElement('div');
  bar.className = 'topbar';
  const bHome = iconButton('home', '', 'Accueil');
  const spacer = document.createElement('div');
  spacer.className = 'spacer';
  const bSound = iconButton(isMuted() ? 'soundOff' : 'soundOn', 'small', 'Son');
  bar.append(bHome, spacer, bSound);

  const card = document.createElement('div');
  card.className = 'break-card';
  const holder = document.createElement('div');
  holder.className = 'break-stage';
  card.appendChild(holder);
  const badge = document.createElement('div');
  badge.className = 'word-letter break-badge';
  badge.innerHTML = glyphIcon(item.id, color, 12);
  card.appendChild(badge);

  const bSay = iconButton('soundOn', 'say-btn', 'Rejouer');
  const bNext = iconButton('bigNext', 'big-next', 'Suivant');
  screen.append(bar, card, bSay, bNext);
  root.appendChild(screen);

  let stop = miniScene(holder, item.id);
  const playful = () => {
    BREAK_SOUND[item.theme]?.();
    badge.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.2) rotate(-6deg)' }, { transform: 'scale(1)' }], { duration: 500, easing: 'ease-out' });
  };
  const sayName = async () => {
    if (mode.id !== 'grand') return;
    const p = await playClip(clipKey(item.id, 'mot'));
    if (!p) say(item.word.text);
  };
  sfx.chime();
  const t1 = window.setTimeout(playful, 700);
  const t2 = window.setTimeout(() => void sayName(), 1500);

  bHome.onclick = () => go({ name: 'grid', collection: 'formes' });
  bNext.onclick = () => go({ name: 'trace', id: neighbour(item.id, 1).id }, { transition: true });
  bSay.onclick = () => {
    stop();
    holder.replaceChildren();
    stop = miniScene(holder, item.id);
    playful();
    void sayName();
  };
  badge.addEventListener('pointerdown', () => {
    playful();
    void sayName();
  });
  bSound.onclick = () => {
    setMuted(!isMuted());
    bSound.innerHTML = ICONS[isMuted() ? 'soundOff' : 'soundOn'];
  };

  return () => {
    clearTimeout(t1);
    clearTimeout(t2);
    stop();
    screen.remove();
  };
}
