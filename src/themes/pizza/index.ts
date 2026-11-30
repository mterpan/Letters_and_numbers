/**
 * PIZZA theme (shape: triangle). Front view of a pizzeria counter.
 *  decor     : warm tiled wall, a shelf with jars, the wooden board, a checked tablecloth.
 *  transform : the triangle becomes a slice of pizza: golden crust along the bottom, tomato sauce
 *              and cheese filling in, in tracing direction.
 *  reward    : a little mouse runs around the slice exactly as traced (from the tip, down to the
 *              left, across, back up), and toppings drop on as it passes each side: tomato slices,
 *              olives, basil. When it is back at the tip, the cheese melts and drips, steam rises,
 *              and the mouse takes a bite ("miam"), then the finale.
 *  taps      : the slice wobbles and the toppings jump; the mouse squeaks; steam puffs.
 */
import { P } from '../../theme';
import { s, place, deg } from '../../fx/svg';
import type { Pt } from '../../engine/geometry';
import { easeOutBack } from '../../fx/anim';
import { sfx } from '../../audio';
import { starBurst } from '../../fx/particles';
import type { ThemeCtx, ThemeModule, RewardRun } from '../types';
import { celebrate, prepReveal, sweepStrokes, fadeGhost, fadeInk } from '../common/celebrate';
import { bounds, gradient, Runner } from '../side/kit';

const TRI = { top: { x: 50, y: 16 }, left: { x: 14, y: 80 }, right: { x: 86, y: 80 } };
const BOARD = 86;

function drawMouse(): { g: SVGGElement; tail: SVGElement } {
  const g = s('g');
  const tail = s('path', { d: 'M-3 0.6 Q-6 2 -7 -0.6', fill: 'none', stroke: '#f783ac', 'stroke-width': 0.4, 'stroke-linecap': 'round' });
  g.appendChild(tail);
  g.appendChild(s('ellipse', { cx: 0, cy: 0, rx: 3.2, ry: 2, fill: '#adb5bd' }));
  g.appendChild(s('circle', { cx: 2.4, cy: -1.4, r: 1.4, fill: '#ced4da' }));
  g.appendChild(s('circle', { cx: 2.4, cy: -1.4, r: 0.8, fill: '#fcc2d7' }));
  g.appendChild(s('path', { d: 'M3 0.2 L5 -0.2 L3.2 -1 Z', fill: '#adb5bd' }));
  g.appendChild(s('circle', { cx: 5, cy: -0.2, r: 0.4, fill: '#f783ac' }));
  g.appendChild(s('circle', { cx: 3.6, cy: -0.9, r: 0.3, fill: P.ink }));
  return { g, tail };
}

interface Scene {
  slice?: SVGGElement;
  toppings: Array<{ g: SVGGElement; x: number; y: number; jump: number }>;
  bitten: boolean;
}
const scenes = new WeakMap<ThemeCtx, Scene>();

/** a point inside the triangle (barycentric), for toppings */
function inside(u: number, v: number): Pt {
  const { top, left, right } = TRI;
  if (u + v > 1) [u, v] = [1 - u, 1 - v];
  return { x: top.x + (left.x - top.x) * u + (right.x - top.x) * v, y: top.y + (left.y - top.y) * u + (right.y - top.y) * v };
}

export const pizzaTheme: ThemeModule = {
  id: 'pizza',
  ghost: { fill: 'rgba(255,255,255,0.7)', edge: 'rgba(232,89,12,0.35)' },
  ink: '#e8590c',

  decor(ctx) {
    const b = bounds(ctx);
    const g = ctx.stage.layers.ground;
    // tiled wall
    g.appendChild(s('rect', { x: b.L, y: b.T, width: b.R - b.L, height: b.B - b.T, fill: '#fff4e6' }));
    for (let y = b.T; y < BOARD; y += 8) for (let x = b.L + ((Math.round(y / 8) % 2) * 4); x < b.R; x += 8) g.appendChild(s('rect', { x: x + 0.3, y: y + 0.3, width: 7.4, height: 7.4, rx: 1, fill: '#ffe8cc' }));
    // a shelf with jars, high on the wall
    const sy = Math.max(b.T + 34, 0);
    g.appendChild(s('rect', { x: b.L, y: sy, width: b.R - b.L, height: 2, fill: '#a0522d' }));
    for (let x = b.L + 6; x < b.R - 4; x += ctx.rand.range(9, 14)) {
      const h = ctx.rand.range(5, 8);
      const col = ctx.rand.pick(['#ff8787', '#ffd43b', '#69db7c', '#e599f7', '#ffa94d']);
      g.appendChild(s('rect', { x: x - 2.4, y: sy - h, width: 4.8, height: h, rx: 1, fill: col, opacity: 0.9 }));
      g.appendChild(s('rect', { x: x - 2.6, y: sy - h - 1, width: 5.2, height: 1.4, rx: 0.4, fill: '#495057' }));
    }
    // counter with a checked tablecloth and the wooden board
    g.appendChild(s('rect', { x: b.L, y: BOARD + 2, width: b.R - b.L, height: b.B - BOARD, fill: '#ffffff' }));
    for (let y = BOARD + 2; y < b.B; y += 5) for (let x = b.L + ((Math.round(y / 5) % 2) * 5); x < b.R; x += 10) g.appendChild(s('rect', { x, y, width: 5, height: 5, fill: '#ff8787', opacity: 0.8 }));
    g.appendChild(s('rect', { x: 4, y: BOARD - 3, width: 92, height: 5, rx: 2, fill: '#c08552' }));
    g.appendChild(s('rect', { x: 92, y: BOARD - 2, width: 10, height: 2.4, rx: 1.2, fill: '#a0522d' }));
    scenes.set(ctx, { toppings: [], bitten: false });
  },

  demoActor() {
    const g = s('g');
    g.appendChild(drawMouse().g);
    return g;
  },

  async transform(ctx) {
    const sc = scenes.get(ctx)!;
    fadeGhost(ctx);
    const p = ctx.strokes[0];
    const { top, left, right } = TRI;
    const slice = s('g');
    const tri = `M${top.x} ${top.y} L${left.x} ${left.y} L${right.x} ${right.y} Z`;
    const cheese = s('path', { d: tri, fill: gradient(ctx, [[0, '#ffe066'], [1, '#fcc419']]), opacity: 0, stroke: '#fab005', 'stroke-width': 1.6, 'stroke-linejoin': 'round' });
    const sauce = s('path', { d: tri, fill: '#f03e3e', opacity: 0, transform: `translate(50 60) scale(1.03) translate(-50 -60)` });
    slice.append(sauce, cheese);
    // crust along the bottom edge
    const crust = s('path', { d: `M${left.x - 1} ${left.y - 1} L${right.x + 1} ${right.y - 1}`, stroke: '#e8a35a', 'stroke-width': 7, 'stroke-linecap': 'round', opacity: 0 });
    const crustHi = s('path', { d: `M${left.x + 2} ${left.y - 2.6} L${right.x - 2} ${right.y - 2.6}`, stroke: '#f5c98a', 'stroke-width': 1.4, 'stroke-linecap': 'round', opacity: 0 });
    const outline = s('path', { d: p.d, fill: 'none', stroke: '#e8590c', 'stroke-width': 1.6, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' });
    slice.append(outline, crust, crustHi);
    ctx.stage.layers.track.appendChild(slice);
    sc.slice = slice;
    const rev = prepReveal(outline, p.length);
    await sweepStrokes(ctx, 1.4, (i, front, k) => {
      rev(front);
      fadeInk(ctx, i, k);
      sauce.setAttribute('opacity', String(Math.min(1, k * 2)));
      cheese.setAttribute('opacity', String(Math.max(0, k * 2 - 0.6)));
      crust.setAttribute('opacity', String(Math.max(0, k * 3 - 1.4)));
      crustHi.setAttribute('opacity', String(Math.max(0, k * 3 - 1.8)));
    }, () => sfx.pop(0.9));
  },

  reward(ctx) {
    return new PizzaReward(ctx, scenes.get(ctx)!);
  },
};

class PizzaReward implements RewardRun {
  private runner: Runner;
  private mouse = drawMouse();
  private pos: Pt = { x: 0, y: 0 };
  private side = -1;
  private partied = false;
  private steamT = 0;
  private wobble = 0;

  constructor(
    private ctx: ThemeCtx,
    private sc: Scene,
  ) {
    ctx.stage.layers.actors.appendChild(this.mouse.g);
    this.runner = new Runner(ctx, 40, 3, 60);
    ctx.scope.add((dt, t) => this.update(dt, t));
  }

  private drop(kind: number, at: Pt, delay: number) {
    const ctx = this.ctx;
    ctx.scope.later(delay, () => {
      const g = s('g');
      if (kind === 0) {
        g.appendChild(s('circle', { r: 3.4, fill: '#e03131' }));
        g.appendChild(s('circle', { r: 2.6, fill: '#ff6b6b' }));
        for (let a = 0; a < 6; a++) g.appendChild(s('ellipse', { cx: Math.cos(a) * 1.4, cy: Math.sin(a) * 1.4, rx: 0.5, ry: 0.3, fill: '#ffe3e3' }));
      } else if (kind === 1) {
        g.appendChild(s('circle', { r: 1.8, fill: '#343a40' }));
        g.appendChild(s('circle', { r: 0.7, fill: '#f03e3e' }));
      } else {
        g.appendChild(s('path', { d: 'M-2.4 0 Q0 -2.4 2.4 0 Q0 2.4 -2.4 0 Z', fill: '#2f9e44' }));
        g.appendChild(s('path', { d: 'M-2.2 0 H2', stroke: '#8ce99a', 'stroke-width': 0.3 }));
      }
      this.sc.slice!.appendChild(g);
      const t = { g, x: at.x, y: at.y, jump: 0 };
      this.sc.toppings.push(t);
      void ctx.scope.tween(0.45, (k) => place(g, at.x, at.y - (1 - k) * 22, kind === 2 ? 30 : 0, 0.6 + 0.4 * k), easeOutBack).then(() => sfx.pop(1.2 + kind * 0.2));
    });
  }

  private sideDone(i: number) {
    // toppings fall near the side the mouse just ran along
    const spots: Array<[number, number]> =
      i === 0 ? [[0.35, 0.1], [0.6, 0.08], [0.8, 0.12]] : i === 1 ? [[0.75, 0.2], [0.5, 0.45], [0.25, 0.7], [0.15, 0.82]] : [[0.1, 0.4], [0.12, 0.65], [0.3, 0.4]];
    spots.forEach(([u, v], n) => this.drop(i, inside(u, v), n * 0.15));
  }

  private update(dt: number, t: number) {
    const st = this.runner.update(dt);
    const p = this.ctx.strokes[0];
    if (st.stroke === 0) {
      // three sides: the two slanted ones are longer than the base
      const L = p.length;
      const s1 = Math.hypot(TRI.left.x - TRI.top.x, TRI.left.y - TRI.top.y);
      const side = st.local < s1 ? 0 : st.local < s1 + (TRI.right.x - TRI.left.x) ? 1 : 2;
      if (side > this.side) {
        if (this.side >= 0 && !this.partied) this.sideDone(this.side);
        this.side = side;
      }
      if (st.local > L - 1.5 && !this.partied) {
        this.sideDone(2);
        this.finale();
      }
    }
    this.pos = { x: st.x, y: st.y };
    // runs on the outside of the slice, belly on the edge
    const nx = Math.sin(st.a) * 2;
    const ny = -Math.cos(st.a) * 2;
    place(this.mouse.g, st.x + nx, st.y + ny, deg(st.a), Math.max(0.01, st.scale) * 1.6);
    this.mouse.tail.setAttribute('d', `M-3 0.6 Q-6 ${2 + Math.sin(t * 12)} -7 ${-0.6 + Math.sin(t * 12 + 1)}`);
    // steam and wobbles
    if (this.partied) {
      this.steamT -= dt;
      if (this.steamT <= 0) {
        this.steamT = 0.3;
        const q = inside(Math.random() * 0.8, Math.random() * 0.8);
        this.ctx.stage.particles.emit({ x: q.x, y: q.y, vx: (Math.random() - 0.5) * 2, vy: -6, drag: 0.4, size: 1, sizeEnd: 3, maxLife: 1.8, color: P.white, alpha: 0.5, shape: 'circle' });
      }
    }
    this.wobble = Math.max(0, this.wobble - dt);
    if (this.sc.slice) this.sc.slice.setAttribute('transform', `rotate(${Math.sin(this.wobble * 30) * this.wobble * 4} 50 80)`);
    for (const tp of this.sc.toppings) {
      tp.jump = Math.max(0, tp.jump - dt);
      if (tp.jump > 0) tp.g.setAttribute('transform', `translate(${tp.x} ${tp.y - Math.sin((tp.jump / 0.4) * Math.PI) * 3})`);
    }
  }

  private finale() {
    this.partied = true;
    const ctx = this.ctx;
    // the cheese melts and drips over the crust
    for (let k = 0; k < 6; k++) {
      const x = TRI.left.x + 8 + k * 11;
      const drip = s('path', { d: `M${x - 1.6} 76 Q${x} 76 ${x + 1.6} 76 L${x + 1} 79 Q${x} 81 ${x - 1} 79 Z`, fill: '#fcc419' });
      this.sc.slice!.appendChild(drip);
      void ctx.scope.tween(1.2, (q) => drip.setAttribute('transform', `translate(${x} ${76 + q * 2.4}) scale(1 ${1 + q * 0.8}) translate(${-x} -76)`), easeOutBack);
    }
    // the mouse takes a bite out of the corner
    ctx.scope.later(0.8, () => {
      sfx.munch();
      this.sc.bitten = true;
      const bite = s('circle', { cx: TRI.right.x - 4, cy: TRI.right.y - 4, r: 4.6, fill: '#ffe8cc' });
      this.sc.slice!.appendChild(bite);
      ctx.stage.particles.burst(14, () => ({ x: TRI.right.x - 4, y: TRI.right.y - 4, vx: (Math.random() - 0.5) * 16, vy: -6 - Math.random() * 8, gravity: 30, size: 0.6, sizeEnd: 0.2, maxLife: 0.8, color: Math.random() < 0.5 ? '#d9a066' : '#ffe066', shape: 'circle' }));
    });
    ctx.scope.later(1.1, () => celebrate(ctx, { colors: ['#f03e3e', '#ffe066', '#2f9e44', '#d9a066', P.white] }));
  }

  tap(q: Pt): boolean {
    const ctx = this.ctx;
    if (Math.hypot(q.x - this.pos.x, q.y - this.pos.y) < 5) {
      sfx.squeak(1.6);
      starBurst(ctx.stage.particles, this.pos.x, this.pos.y, ['#fcc2d7', P.white], 6, 14);
      return true;
    }
    const { top, left, right } = TRI;
    const insideTri = q.y > top.y && q.y < left.y + 3 && Math.abs(q.x - top.x) < ((q.y - top.y) / (left.y - top.y)) * (right.x - top.x) + 3;
    if (insideTri) {
      this.wobble = 0.5;
      this.sc.toppings.forEach((tp, i) => ctx.scope.later(i * 0.03, () => (tp.jump = 0.4)));
      sfx.munch();
      return true;
    }
    return false;
  }
}
