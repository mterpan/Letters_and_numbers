/**
 * SOLEIL theme (shape: round). Front view of a sleepy countryside at dawn.
 *  decor     : pale grey-blue dawn sky, clouds, hills with little houses, closed flowers.
 *  transform : the round becomes a golden ring drawn in tracing direction, then fills into a big
 *              sleeping sun (eyes closed).
 *  reward    : a spark of light runs around the sun exactly as traced (from the top, to the left),
 *              and the rays sprout behind it one after another. When the ring is closed, the sun
 *              opens its eyes and smiles, the sky turns blue, the clouds drift away, the flowers open
 *              and the houses' windows light up. Then the finale.
 *  taps      : the sun giggles and winks, rays spin; flowers bounce; clouds puff away.
 */
import { P } from '../../theme';
import { s, place } from '../../fx/svg';
import { type Pt, pointAt } from '../../engine/geometry';
import { easeOutBack, easeOutCubic } from '../../fx/anim';
import { sfx } from '../../audio';
import { starBurst } from '../../fx/particles';
import type { ThemeCtx, ThemeModule, RewardRun } from '../types';
import { celebrate, prepReveal, sweepStrokes, fadeGhost, fadeInk } from '../common/celebrate';
import { sky, clouds, hills, gradient, Runner } from '../side/kit';

const GROUND = 100;
const C = { x: 50, y: 50 };
const R = 36;

interface Scene {
  day: SVGRectElement;
  flowers: Array<{ g: SVGGElement; petals: SVGGElement; x: number; y: number; bounce: number }>;
  windows: SVGElement[];
  cloudItems: Array<{ g: SVGGElement; x: number; y: number; v: number }>;
  sun?: { g: SVGGElement; rays: SVGGElement; eyesOpen: SVGGElement; eyesShut: SVGGElement; mouth: SVGElement; cheeks: SVGGElement; rayEls: SVGElement[] };
}
const scenes = new WeakMap<ThemeCtx, Scene>();

export const soleilTheme: ThemeModule = {
  id: 'soleil',
  ghost: { fill: 'rgba(255,255,255,0.6)', edge: 'rgba(240,140,0,0.35)' },
  ink: '#f59f00',

  decor(ctx) {
    const b = sky(ctx, [[0, '#9aa9c6'], [0.6, '#d3d9e6'], [1, '#f1e8dc']]);
    const g = ctx.stage.layers.ground;
    // the blue day sky, revealed at the end
    const day = s('rect', { x: b.L, y: b.T, width: b.R - b.L, height: b.B - b.T, fill: gradient(ctx, [[0, '#4dabf7'], [0.6, '#a5d8ff'], [1, '#fff3bf']]), opacity: 0 });
    g.appendChild(day);
    const cloudItems = clouds(ctx, b.T + 24, GROUND - 30, Math.max(4, Math.round((b.R - b.L) / 26)));
    hills(ctx, GROUND - 6, '#a9e34b', 7, 70);
    hills(ctx, GROUND, '#82c91e', 5, 50, 15);
    g.appendChild(s('rect', { x: b.L, y: GROUND + 3, width: b.R - b.L, height: b.B - GROUND, fill: '#82c91e' }));
    // little houses on the hills (windows light up at the end)
    const windows: SVGElement[] = [];
    for (const hx of [b.L + 14, 10, 90, b.R - 16]) {
      const h = s('g', { transform: `translate(${hx} ${GROUND + 2})` });
      h.appendChild(s('rect', { x: -4, y: -6, width: 8, height: 6, fill: '#fff4e6' }));
      h.appendChild(s('path', { d: 'M-5 -6 L0 -10 L5 -6 Z', fill: '#e8590c' }));
      const w = s('rect', { x: -2.6, y: -4.4, width: 2, height: 2, fill: '#868e96' });
      const w2 = s('rect', { x: 0.8, y: -4.4, width: 2, height: 2, fill: '#868e96' });
      h.append(w, w2);
      windows.push(w, w2);
      g.appendChild(h);
    }
    // closed flowers in the grass
    const flowers: Scene['flowers'] = [];
    for (let i = 0; i < Math.round((b.R - b.L) / 7); i++) {
      const x = ctx.rand.range(b.L, b.R);
      const y = GROUND + ctx.rand.range(6, Math.min(40, b.B - GROUND - 2));
      const f = s('g');
      f.appendChild(s('path', { d: 'M0 0 V-3.4', stroke: '#2f9e44', 'stroke-width': 0.5 }));
      const petals = s('g', { transform: 'translate(0 -3.8) scale(0.35)' });
      const col = ctx.rand.pick([P.pink, P.yellow, '#ffffff', '#b197fc', '#ff8787', '#74c0fc']);
      for (let k = 0; k < 6; k++) petals.appendChild(s('ellipse', { cx: 0, cy: -1.4, rx: 0.8, ry: 1.4, fill: col, transform: `rotate(${k * 60})` }));
      petals.appendChild(s('circle', { r: 0.8, fill: '#ffd43b' }));
      f.appendChild(petals);
      ctx.stage.layers.shadows.appendChild(f);
      place(f, x, y);
      flowers.push({ g: f, petals, x, y, bounce: 0 });
    }
    scenes.set(ctx, { day, flowers, windows, cloudItems });
  },

  demoActor() {
    const g = s('g');
    g.append(s('circle', { r: 3, fill: '#fff3bf', opacity: 0.6 }), s('circle', { r: 1.8, fill: '#ffd43b' }));
    return g;
  },

  async transform(ctx) {
    const sc = scenes.get(ctx)!;
    fadeGhost(ctx);
    const p = ctx.strokes[0];
    const g = s('g');
    ctx.stage.layers.track.appendChild(g);
    const rays = s('g');
    g.appendChild(rays);
    const disc = s('g', { opacity: 0 });
    disc.append(s('circle', { cx: C.x, cy: C.y, r: R + 3, fill: '#fff3bf', opacity: 0.5 }), s('circle', { cx: C.x, cy: C.y, r: R, fill: gradient(ctx, [[0, '#ffe066'], [1, '#fcc419']]) }), s('circle', { cx: C.x - 8, cy: C.y - 10, r: R * 0.55, fill: '#fff3bf', opacity: 0.35 }));
    g.appendChild(disc);
    const ring = s('path', { d: p.d, fill: 'none', stroke: '#fab005', 'stroke-width': 4, 'stroke-linecap': 'round' });
    g.appendChild(ring);
    const rev = prepReveal(ring, p.length);
    // face (sleeping for now)
    const face = s('g', { opacity: 0 });
    const eyesShut = s('g');
    for (const dx of [-11, 11]) eyesShut.appendChild(s('path', { d: `M${C.x + dx - 4} ${C.y - 5} Q${C.x + dx} ${C.y - 1.6} ${C.x + dx + 4} ${C.y - 5}`, fill: 'none', stroke: '#e67700', 'stroke-width': 1.4, 'stroke-linecap': 'round' }));
    const eyesOpen = s('g', { opacity: 0 });
    for (const dx of [-11, 11]) {
      eyesOpen.appendChild(s('ellipse', { cx: C.x + dx, cy: C.y - 5, rx: 3, ry: 3.6, fill: P.ink }));
      eyesOpen.appendChild(s('circle', { cx: C.x + dx + 1, cy: C.y - 6.4, r: 1.1, fill: P.white }));
    }
    const cheeks = s('g', { opacity: 0 });
    for (const dx of [-17, 17]) cheeks.appendChild(s('ellipse', { cx: C.x + dx, cy: C.y + 4, rx: 4, ry: 2.4, fill: '#ff8787', opacity: 0.7 }));
    const mouth = s('path', { d: `M${C.x - 5} ${C.y + 8} Q${C.x} ${C.y + 9} ${C.x + 5} ${C.y + 8}`, fill: 'none', stroke: '#e67700', 'stroke-width': 1.4, 'stroke-linecap': 'round' });
    face.append(eyesShut, eyesOpen, cheeks, mouth);
    g.appendChild(face);
    sc.sun = { g, rays, eyesOpen, eyesShut, mouth, cheeks, rayEls: [] };
    // 12 rays, hidden: they sprout during the reward
    for (let i = 0; i < 12; i++) {
      const a = -Math.PI / 2 - (i * Math.PI) / 6; // counter-clockwise from the top, like the tracing
      const r = s('path', { d: `M${-2.6} ${-R - 4} L0 ${-R - 13} L2.6 ${-R - 4} Z`, fill: '#fab005', transform: `translate(${C.x} ${C.y}) rotate(${((a + Math.PI / 2) * 180) / Math.PI}) scale(0)` });
      rays.appendChild(r);
      sc.sun.rayEls.push(r);
    }
    await sweepStrokes(
      ctx,
      1.5,
      (i, front, k) => {
        rev(front);
        fadeInk(ctx, i, k);
        const q = pointAt(p, front);
        ctx.stage.particles.emit({ x: q.x, y: q.y, vx: (Math.random() - 0.5) * 10, vy: (Math.random() - 0.5) * 10, size: 1, sizeEnd: 0.2, maxLife: 0.5, color: Math.random() < 0.5 ? '#ffd43b' : P.white, shape: 'star' });
      },
      () => {
        void ctx.scope.tween(0.7, (k) => {
          disc.setAttribute('opacity', String(k));
          disc.setAttribute('transform', `translate(${C.x} ${C.y}) scale(${0.6 + 0.4 * k}) translate(${-C.x} ${-C.y})`);
          face.setAttribute('opacity', String(Math.max(0, k * 2 - 1)));
        }, easeOutBack);
        sfx.chime();
      },
    );
    await ctx.scope.wait(0.4);
  },

  reward(ctx) {
    return new SoleilReward(ctx, scenes.get(ctx)!);
  },
};

class SoleilReward implements RewardRun {
  private runner: Runner;
  private spark: SVGGElement;
  private nextRay = 0;
  private awake = false;
  private giggle = 0;
  private wink = 0;

  constructor(
    private ctx: ThemeCtx,
    private sc: Scene,
  ) {
    this.spark = s('g');
    this.spark.append(s('circle', { r: 4.4, fill: '#fff3bf', opacity: 0.6 }), s('circle', { r: 2.4, fill: P.white }));
    ctx.stage.layers.actors.appendChild(this.spark);
    this.runner = new Runner(ctx, 38, 3, 60);
    ctx.scope.add((dt, t) => this.update(dt, t));
  }

  private update(dt: number, t: number) {
    const sun = this.sc.sun!;
    this.giggle = Math.max(0, this.giggle - dt);
    this.wink = Math.max(0, this.wink - dt);
    const st = this.runner.update(dt);
    // the spark slows down after the sun is awake: a calm halo going round
    if (this.awake) this.runner.vmax = 16;
    place(this.spark, st.x, st.y, 0, Math.max(0.01, st.scale) * (1 + Math.sin(t * 10) * 0.12));
    if (Math.random() < dt * 30) this.ctx.stage.particles.emit({ x: st.x, y: st.y, vx: (Math.random() - 0.5) * 6, vy: (Math.random() - 0.5) * 6, size: 0.9, sizeEnd: 0.1, maxLife: 0.6, color: Math.random() < 0.5 ? '#ffd43b' : P.white, shape: 'star' });
    // rays sprout behind the spark
    if (!this.awake && st.stroke === 0) {
      const p = this.ctx.strokes[0];
      while (this.nextRay < 12 && st.local >= (this.nextRay / 12) * p.length + 2) {
        const el = sun.rayEls[this.nextRay];
        const base = el.getAttribute('transform')!.replace(/ scale\([^)]*\)$/, '');
        void this.ctx.scope.tween(0.4, (k) => el.setAttribute('transform', `${base} scale(${Math.max(0.01, k)})`), easeOutBack);
        sfx.xylo(this.nextRay);
        this.nextRay++;
      }
      if (st.local > p.length - 1.5) this.wakeUp();
    }
    // the awake sun: rays turning slowly, gentle breathing, giggles
    if (this.awake) {
      const k = 1 + Math.sin(t * 2) * 0.015 + (this.giggle > 0 ? Math.sin(t * 40) * 0.02 : 0);
      sun.g.setAttribute('transform', `translate(${C.x} ${C.y}) scale(${k}) translate(${-C.x} ${-C.y})`);
      sun.rays.setAttribute('transform', `rotate(${t * 8} ${C.x} ${C.y})`);
      sun.eyesOpen.setAttribute('transform', this.wink > 0 ? `translate(0 ${C.y - 5}) scale(1 0.15) translate(0 ${-(C.y - 5)})` : '');
    }
    for (const f of this.sc.flowers) {
      f.bounce = Math.max(0, f.bounce - dt);
      place(f.g, f.x, f.y - Math.sin((f.bounce / 0.5) * Math.PI) * 2);
    }
  }

  private wakeUp() {
    this.awake = true;
    const ctx = this.ctx;
    const sun = this.sc.sun!;
    sfx.sparkle();
    sun.eyesShut.setAttribute('opacity', '0');
    sun.eyesOpen.setAttribute('opacity', '1');
    void ctx.scope.tween(0.6, (k) => {
      sun.mouth.setAttribute('d', `M${C.x - 9} ${C.y + 7} Q${C.x} ${C.y + 9 + k * 9} ${C.x + 9} ${C.y + 7}`);
      sun.cheeks.setAttribute('opacity', String(k));
    }, easeOutBack);
    void ctx.scope.tween(2, (k) => this.sc.day.setAttribute('opacity', String(k)), easeOutCubic);
    // clouds drift away from the sun
    for (const c of this.sc.cloudItems) c.v = (c.x < C.x ? -1 : 1) * 14;
    // flowers open one after another
    this.sc.flowers.forEach((f, i) => ctx.scope.later(0.3 + (Math.abs(f.x - C.x) / 120) * 1.5 + (i % 3) * 0.05, () => {
      void ctx.scope.tween(0.5, (k) => f.petals.setAttribute('transform', `translate(0 -3.8) scale(${0.35 + 0.65 * k})`), easeOutBack);
    }));
    this.sc.windows.forEach((w, i) => ctx.scope.later(0.6 + i * 0.1, () => w.setAttribute('fill', '#ffe066')));
    ctx.scope.later(0.5, () => sfx.chirp());
    ctx.scope.later(1, () => celebrate(ctx, { colors: ['#ffd43b', '#fab005', '#ff8787', '#74c0fc', P.white], confetti: 'star' }));
  }

  tap(q: Pt): boolean {
    const ctx = this.ctx;
    if (Math.hypot(q.x - C.x, q.y - C.y) < R + 4) {
      if (!this.awake) return false;
      this.giggle = 0.6;
      this.wink = 0.4;
      sfx.squeak(1.2);
      ctx.scope.later(0.15, () => sfx.squeak(1.4));
      starBurst(ctx.stage.particles, q.x, q.y, ['#ffd43b', P.white, '#ff8787'], 10, 22);
      this.sc.sun!.rays.animate([{ opacity: 1 }, { opacity: 0.6 }, { opacity: 1 }], { duration: 400 });
      return true;
    }
    for (const f of this.sc.flowers) {
      if (Math.hypot(q.x - f.x, q.y - (f.y - 3)) < 3.5) {
        f.bounce = 0.5;
        sfx.pop(1.3);
        return true;
      }
    }
    return false;
  }
}
