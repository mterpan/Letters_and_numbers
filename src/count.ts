/**
 * Counting, for the Digits collection: once a digit is traced and its theme has come to life,
 * as many little things as its value pop up one by one on the digit (3 → three little cars on the
 * road of the 3), each with its sound, while a voice counts "un… deux… trois !". The last one starts
 * the finale. Tapping them counts again. Zero gets its own little scene where everything vanishes.
 *
 * The voice is the parent's recording of the number word (key "3-mot", recorded in the parents'
 * area), or the device voice when there is none.
 */
import { P } from './theme';
import { s, place } from './fx/svg';
import { type Pt, pointAt, angleAt } from './engine/geometry';
import { easeOutBack } from './fx/anim';
import { sfx } from './audio';
import { say } from './speech';
import { starBurst } from './fx/particles';
import type { ThemeCtx, ThemeId } from './themes/types';
import { celebrate } from './themes/common/celebrate';
import { playClip } from './recording/play';
import { clipKey } from './recording/store';
import { NUMBER_WORDS } from './numbers';

/** Say a number: the parent's recording if there is one, else the device voice. */
export async function sayNumber(n: number, excl = false) {
  const p = await playClip(clipKey(String(n), 'mot'));
  if (!p) say(NUMBER_WORDS[n] + (excl ? ' !' : ''));
  return p;
}

/** The little thing counted for each digit's theme (drawn around 0,0, about 8 units wide). */
export function countable(theme: ThemeId, i = 0): SVGGElement {
  const g = s('g');
  const col = ['#ff6b6b', '#4dabf7', '#ffd43b', '#69db7c', '#f783ac', '#b197fc', '#ffa94d', '#38d9a9', '#ff8787'][i % 9];
  switch (theme) {
    case 'avion':
      g.append(s('path', { d: 'M-4 0 Q-1 -1.4 3.6 -1 Q4.6 -0.6 4.6 0 Q4.6 0.6 3.6 1 Q-1 1.4 -4 0.6 Z', fill: col }), s('path', { d: 'M-0.6 -0.8 L-2 -4 L0.4 -4 L1.6 -0.8 Z M-0.6 0.8 L-2 4 L0.4 4 L1.6 0.8 Z', fill: '#e9ecef' }), s('path', { d: 'M-4 0 L-5 -2.4 L-3.6 -2.4 L-2.6 -0.4 Z', fill: col }), s('circle', { cx: 2.6, cy: -0.3, r: 0.5, fill: '#a5d8ff' }));
      break;
    case 'bateau':
      g.append(s('path', { d: 'M-4.4 1 L4.4 1 L3 3.4 L-3 3.4 Z', fill: col }), s('path', { d: 'M0 0.8 V-5 L3.6 0.4 Z', fill: P.white }), s('path', { d: 'M-0.4 0.4 V-4 L-3 0.4 Z', fill: '#fff4d6' }), s('path', { d: 'M0 -5 L1.6 -4.4 L0 -3.8 Z', fill: '#ffd43b' }));
      break;
    case 'voiture':
      g.append(s('path', { d: 'M-4.4 1.6 L-4.4 -0.4 Q-4 -1.2 -2.6 -1.4 L-1.4 -3 Q0 -3.6 1.6 -3 L2.8 -1.4 Q4.4 -1.2 4.6 0 L4.6 1.6 Z', fill: col }), s('path', { d: 'M-1 -2.6 L1.4 -2.6 L2.2 -1.4 L-1.8 -1.4 Z', fill: '#d0ebff' }), s('circle', { cx: -2.4, cy: 1.8, r: 1.2, fill: P.ink }), s('circle', { cx: 2.6, cy: 1.8, r: 1.2, fill: P.ink }), s('circle', { cx: -2.4, cy: 1.8, r: 0.45, fill: '#ced4da' }), s('circle', { cx: 2.6, cy: 1.8, r: 0.45, fill: '#ced4da' }));
      break;
    case 'train':
      g.append(s('rect', { x: -4.4, y: -3, width: 8.8, height: 4.4, rx: 0.8, fill: col }), s('rect', { x: -3.4, y: -2.2, width: 2.6, height: 1.8, rx: 0.4, fill: '#d0ebff' }), s('rect', { x: 0.8, y: -2.2, width: 2.6, height: 1.8, rx: 0.4, fill: '#d0ebff' }), s('circle', { cx: -2.6, cy: 2, r: 1.1, fill: P.ink }), s('circle', { cx: 2.6, cy: 2, r: 1.1, fill: P.ink }));
      break;
    case 'papillon':
      g.append(s('ellipse', { cx: -2, cy: -1.4, rx: 2.2, ry: 2.8, fill: col, transform: 'rotate(-20 -2 -1.4)' }), s('ellipse', { cx: 2, cy: -1.4, rx: 2.2, ry: 2.8, fill: col, transform: 'rotate(20 2 -1.4)' }), s('ellipse', { cx: -1.6, cy: 2, rx: 1.4, ry: 1.8, fill: col, opacity: 0.8 }), s('ellipse', { cx: 1.6, cy: 2, rx: 1.4, ry: 1.8, fill: col, opacity: 0.8 }), s('rect', { x: -0.4, y: -3, width: 0.8, height: 6, rx: 0.4, fill: P.ink }), s('path', { d: 'M-0.2 -3 L-1.4 -5 M0.2 -3 L1.4 -5', stroke: P.ink, 'stroke-width': 0.3 }));
      break;
    case 'grenouille':
      g.append(s('ellipse', { cx: 0, cy: 0.6, rx: 3.8, ry: 2.6, fill: '#51cf66' }), s('circle', { cx: -1.6, cy: -1.8, r: 1.3, fill: '#51cf66' }), s('circle', { cx: 1.6, cy: -1.8, r: 1.3, fill: '#51cf66' }), s('circle', { cx: -1.6, cy: -1.9, r: 0.8, fill: P.white }), s('circle', { cx: 1.6, cy: -1.9, r: 0.8, fill: P.white }), s('circle', { cx: -1.5, cy: -1.9, r: 0.4, fill: P.ink }), s('circle', { cx: 1.7, cy: -1.9, r: 0.4, fill: P.ink }), s('path', { d: 'M-1.6 1 Q0 2.2 1.6 1', fill: 'none', stroke: '#2b8a3e', 'stroke-width': 0.4 }));
      break;
    case 'dinosaure':
      g.append(s('ellipse', { cx: 0, cy: 0.6, rx: 3.2, ry: 3.8, fill: '#fff9db', stroke: '#e9c98b', 'stroke-width': 0.4 }), s('path', { d: 'M-3 0 L-1.6 -1 L-0.4 0.2 L1 -1 L2.2 0.2 L3 -0.6', fill: 'none', stroke: '#e9c98b', 'stroke-width': 0.4 }), s('ellipse', { cx: 0.4, cy: -2.8, rx: 2, ry: 1.6, fill: col }), s('circle', { cx: 1.2, cy: -3.2, r: 0.35, fill: P.ink }), s('circle', { cx: -0.6, cy: -4.2, r: 0.4, fill: col }));
      break;
    case 'otarie':
      g.append(s('ellipse', { rx: 3.4, ry: 1.6, fill: col }), s('path', { d: 'M-2.8 0 L-5 -1.8 L-4.4 0 L-5 1.8 Z', fill: col }), s('ellipse', { cx: 0.6, cy: -0.5, rx: 1.8, ry: 0.45, fill: P.white, opacity: 0.5 }), s('circle', { cx: 2, cy: -0.3, r: 0.4, fill: P.ink }));
      break;
    case 'quilles':
      g.append(s('path', { d: 'M0 -5 Q1.4 -5 1.4 -3.4 Q1.4 -2.2 0.9 -1.4 Q2.6 0 2.6 2.4 Q2.6 4.4 0 4.6 Q-2.6 4.4 -2.6 2.4 Q-2.6 0 -0.9 -1.4 Q-1.4 -2.2 -1.4 -3.4 Q-1.4 -5 0 -5 Z', fill: P.white, stroke: '#ced4da', 'stroke-width': 0.3 }), s('rect', { x: -1.2, y: -2.4, width: 2.4, height: 0.6, fill: '#fa5252' }), s('rect', { x: -1, y: -1.6, width: 2, height: 0.4, fill: '#fa5252' }));
      break;
    default:
      // a star
      g.appendChild(s('path', { d: 'M0 -4.4 L1.3 -1.4 L4.4 -1.2 L2 0.9 L2.8 4 L0 2.4 L-2.8 4 L-2 0.9 L-4.4 -1.2 L-1.3 -1.4 Z', fill: '#ffd43b', stroke: '#f59f00', 'stroke-width': 0.4 }));
  }
  return g;
}

/** Evenly spaced spots on the digit's strokes (in tracing order), slightly above the line. */
function spotsOn(ctx: ThemeCtx, n: number): Array<{ p: Pt; a: number }> {
  const total = ctx.strokes.reduce((a, p) => a + p.length, 0);
  const out: Array<{ p: Pt; a: number }> = [];
  for (let k = 0; k < n; k++) {
    let d = ((k + 0.5) / n) * total;
    let i = 0;
    while (i < ctx.strokes.length - 1 && d > ctx.strokes[i].length) d -= ctx.strokes[i++].length;
    out.push({ p: pointAt(ctx.strokes[i], d), a: angleAt(ctx.strokes[i], d, 2) });
  }
  return out;
}

export interface Counter {
  tap(p: Pt): boolean;
  /** seconds the whole counting takes (to show the "next" button after it) */
  duration: number;
}

const STEP = 1.15;

/** Count `n` things on the digit. */
export function startCounting(ctx: ThemeCtx, n: number, theme: ThemeId): Counter {
  if (n === 0) return zeroScene(ctx);
  const spots = spotsOn(ctx, n);
  const items: Array<{ g: SVGGElement; badge: SVGGElement; x: number; y: number }> = [];
  let counting = false;

  const pulse = (k: number, last: boolean) => {
    const it = items[k];
    void ctx.scope.tween(0.45, (q) => place(it.g, it.x, it.y, 0, 1.5 * (1 + Math.sin(q * Math.PI) * 0.45)));
    it.badge.setAttribute('opacity', '1');
    void ctx.scope.tween(0.5, (q) => it.badge.setAttribute('transform', `translate(${it.x} ${it.y - 9}) scale(${0.6 + Math.sin(q * Math.PI) * 0.7 + 0.4})`), easeOutBack);
    sfx.xylo(k);
    starBurst(ctx.stage.particles, it.x, it.y, [P.yellow, P.white], 6, 14);
    void sayNumber(k + 1, last);
  };

  const recount = () => {
    if (counting) return;
    counting = true;
    items.forEach((_, k) => ctx.scope.later(k * STEP * 0.85, () => pulse(k, k === items.length - 1)));
    ctx.scope.later(items.length * STEP * 0.85, () => (counting = false));
  };

  counting = true;
  spots.forEach((sp, k) =>
    ctx.scope.later(k * STEP, () => {
      const g = s('g');
      g.appendChild(countable(theme, k));
      // the number, in a little bubble above
      const badge = s('g', { opacity: 0 });
      badge.append(s('circle', { r: 3.6, fill: P.white, stroke: '#ffd43b', 'stroke-width': 0.8 }), s('text', { y: 1.6, 'text-anchor': 'middle', 'font-size': 5, 'font-weight': 700, fill: P.ink, 'font-family': 'Andika, sans-serif' }));
      (badge.lastChild as SVGTextElement).textContent = String(k + 1);
      ctx.stage.layers.overhead.append(g, badge);
      const x = sp.p.x;
      const y = sp.p.y;
      items.push({ g, badge, x, y });
      // arrives with a bounce from a little above
      void ctx.scope.tween(0.5, (q) => place(g, x, y - (1 - q) * 14, 0, 1.5 * Math.max(0.01, q)), easeOutBack);
      ctx.scope.later(0.15, () => pulse(k, k === n - 1));
      if (k === n - 1) {
        ctx.scope.later(0.7, () => celebrate(ctx));
        ctx.scope.later(1, () => (counting = false));
      }
    }),
  );

  return {
    duration: n * STEP + 1,
    tap(p: Pt) {
      if (!items.some((it) => Math.hypot(p.x - it.x, p.y - it.y) < 7)) return false;
      recount();
      return true;
    },
  };
}

/** Zero: three stars twinkle on the 0… then pop away one by one: "zéro, il n'y a plus rien !" */
function zeroScene(ctx: ThemeCtx): Counter {
  const spots = spotsOn(ctx, 3);
  const stars = spots.map((sp, k) => {
    const g = countable('fusee' as ThemeId, k);
    ctx.stage.layers.overhead.appendChild(g);
    void ctx.scope.tween(0.45, (q) => place(g, sp.p.x, sp.p.y, 0, 1.6 * Math.max(0.01, q)), easeOutBack);
    sfx.twinkle(k);
    return { g, x: sp.p.x, y: sp.p.y };
  });
  stars.forEach((st, k) =>
    ctx.scope.later(1.4 + k * 0.7, () => {
      sfx.pop(1.4 - k * 0.2);
      ctx.stage.particles.burst(12, () => ({ x: st.x, y: st.y, vx: (Math.random() - 0.5) * 22, vy: (Math.random() - 0.5) * 22, drag: 2, size: 1, sizeEnd: 2.4, maxLife: 0.6, color: '#f1f3f5', alpha: 0.8, shape: 'circle' }));
      void ctx.scope.tween(0.25, (q) => place(st.g, st.x, st.y, q * 90, 1.6 * (1 - q) + 0.01)).then(() => st.g.remove());
    }),
  );
  const sayZero = async () => {
    const p = await playClip(clipKey('0', 'phrase'));
    if (!p) say('zéro, il n’y a plus rien !');
  };
  ctx.scope.later(3.6, () => {
    sfx.boing();
    void sayZero();
    ctx.scope.later(0.6, () => celebrate(ctx, { colors: ['#ffd43b', '#e9ecef', '#74c0fc', P.white], confetti: 'star' }));
  });
  return {
    duration: 4.6,
    tap(p: Pt) {
      if (Math.hypot(p.x - 50, p.y - 50) > 40) return false;
      sfx.boing();
      void sayZero();
      return true;
    },
  };
}
