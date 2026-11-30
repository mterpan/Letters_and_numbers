/**
 * USINE À BONBONS theme (U) — a candy factory.
 *  transform : a conveyor belt is assembled along each stroke in tracing order (striped side rails,
 *              rollers popping in), then the belt starts moving in the tracing direction.
 *  reward    : a parade of sweets rides the belt along the tracing — wrapped bonbons, a lollipop,
 *              a jelly bear — wobbling and sparkling.
 *  taps      : a sweet spins with a "ding"; gumball machines pop out a gumball; lollipops spin.
 *  finale    : fireworks and a rain of sweets.
 */
import { P } from '../../theme';
import { s, deg } from '../../fx/svg';
import { type Pt, type SampledPath, pointAt, angleAt } from '../../engine/geometry';
import { easeOutBack } from '../../fx/anim';
import { sfx } from '../../audio';
import { starBurst } from '../../fx/particles';
import type { ThemeCtx, ThemeModule, RewardRun } from '../types';
import { candyScenery } from '../scenery';
import { Convoy, type Vehicle } from '../common/convoy';
import { Portals, portalSparkle } from '../common/portals';
import { celebrate, prepReveal, sweepStrokes, fadeGhost, fadeInk } from '../common/celebrate';

const CANDY = [P.pink, P.teal, P.yellow, P.purple, P.orange, P.red];

function wrapped(col: string): Vehicle {
  const g = s('g');
  const body = s('g');
  for (const x of [-1, 1]) body.appendChild(s('path', { d: `M${x * 1.8} 0 L${x * 3.4} -1.4 L${x * 3.4} 1.4 Z`, fill: col, opacity: 0.85 }));
  body.appendChild(s('ellipse', { rx: 2.2, ry: 1.7, fill: col }));
  body.appendChild(s('path', { d: 'M-1.6 -1 L1.6 1 M-0.6 -1.6 L1.6 0', stroke: P.white, 'stroke-width': 0.45, opacity: 0.7 }));
  body.appendChild(s('ellipse', { cx: -0.6, cy: -0.7, rx: 0.7, ry: 0.35, fill: P.white, opacity: 0.6 }));
  g.appendChild(body);
  const shadow = s('g');
  shadow.appendChild(s('ellipse', { rx: 3, ry: 1.8, fill: P.shadow }));
  return { g, body, shadow, length: 7, bogie: 1, gapBefore: 2.4 };
}

function lollipop(col: string): Vehicle {
  const g = s('g');
  const body = s('g');
  body.appendChild(s('rect', { x: -5, y: -0.3, width: 4, height: 0.6, rx: 0.3, fill: P.white }));
  body.appendChild(s('circle', { cx: 0.6, r: 2.4, fill: P.white }));
  body.appendChild(s('path', { d: 'M0.6 0 m0.4 0 a0.4 0.4 0 1 1 -0.8 0 a1 1 0 1 1 2 0 a1.6 1.6 0 1 1 -3.2 0 a2.1 2.1 0 1 1 4.2 0', fill: 'none', stroke: col, 'stroke-width': 0.6 }));
  g.appendChild(body);
  const shadow = s('g');
  shadow.appendChild(s('circle', { cx: 0.6, r: 2.4, fill: P.shadow }));
  return { g, body, shadow, length: 7, bogie: 1, gapBefore: 2.4 };
}

function jellyBear(col: string): Vehicle {
  const g = s('g');
  const body = s('g', { opacity: 0.92 });
  for (const [x, y, r] of [
    [-1.4, -1.4, 0.7],
    [-1.4, 1.4, 0.7],
    [1.2, -1.4, 0.6],
    [1.2, 1.4, 0.6],
  ])
    body.appendChild(s('circle', { cx: x, cy: y, r, fill: col }));
  body.appendChild(s('ellipse', { rx: 2, ry: 1.6, fill: col }));
  body.appendChild(s('circle', { cx: 2.2, r: 1.3, fill: col }));
  for (const y of [-1, 1]) body.appendChild(s('circle', { cx: 2.4, cy: y * 1.1, r: 0.45, fill: col }));
  body.appendChild(s('ellipse', { cx: -0.5, cy: -0.6, rx: 0.8, ry: 0.4, fill: P.white, opacity: 0.55 }));
  g.appendChild(body);
  const shadow = s('g');
  shadow.appendChild(s('ellipse', { rx: 3, ry: 2, fill: P.shadow }));
  return { g, body, shadow, length: 7, bogie: 1, gapBefore: 2.4 };
}

let machines: Array<{ x: number; y: number }> = [];

export const bonbonsTheme: ThemeModule = {
  id: 'bonbons',
  ghost: { fill: 'rgba(255,255,255,0.7)', edge: 'rgba(200,100,140,0.4)' },
  ink: '#f78fb3',

  decor(ctx) {
    machines = candyScenery(ctx).machines;
    for (const m of machines) {
      ctx.stage.tappables.push({
        x: m.x,
        y: m.y,
        r: 4,
        tap: () => {
          sfx.ding(1.2);
          ctx.stage.particles.emit({ x: m.x, y: m.y, vx: (Math.random() - 0.5) * 20, vy: -16, gravity: 30, size: 0.8, sizeEnd: 0.8, maxLife: 1.2, color: CANDY[Math.floor(Math.random() * CANDY.length)], shape: 'circle' });
        },
      });
    }
  },

  demoActor() {
    const w = wrapped(P.pink);
    const g = s('g');
    g.appendChild(w.g);
    return g;
  },

  async transform(ctx) {
    fadeGhost(ctx);
    const belts = ctx.strokes.map((p) => buildBelt(ctx, p));
    await sweepStrokes(
      ctx,
      1.1,
      (i, front, k) => {
        const b = belts[i];
        b.reveal.forEach((f) => f(front));
        for (const r of b.rollers) {
          if (r.shown || r.s > front) continue;
          r.shown = true;
          r.el.style.visibility = '';
          void ctx.scope.tween(0.25, (q) => r.el.setAttribute('transform', `translate(${r.x} ${r.y}) rotate(${r.a}) scale(${Math.max(0.01, q)})`), easeOutBack);
          sfx.click(1.5);
        }
        fadeInk(ctx, i, k);
      },
      (i) => {
        belts[i].flow.setAttribute('opacity', '0.9');
        const end = pointAt(ctx.strokes[i], ctx.strokes[i].length);
        starBurst(ctx.stage.particles, end.x, end.y, CANDY, 10, 20);
        sfx.ding();
      },
    );
  },

  reward(ctx) {
    return new CandyReward(ctx);
  },
};

function buildBelt(ctx: ThemeCtx, path: SampledPath) {
  const g = s('g');
  ctx.stage.layers.track.appendChild(g);
  const L = path.length;
  const mk = (d: string, stroke: string, w: number, extra: Record<string, string | number> = {}) => {
    const el = s('path', { d, fill: 'none', stroke, 'stroke-width': w, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', ...extra });
    g.appendChild(el);
    return prepReveal(el, L);
  };
  const reveal = [mk(path.d, P.shadow, 13.6), mk(path.d, P.white, 12.6), mk(path.d, P.pink, 12.6, { 'stroke-dasharray': '1.2 1.2' }), mk(path.d, '#6f6b88', 9.6)];
  // moving belt texture
  const flow = s('path', { d: path.d, fill: 'none', stroke: '#8a86a3', 'stroke-width': 9, 'stroke-dasharray': '0.6 2.4', class: 'flow', opacity: 0, style: 'animation-duration:1.2s' });
  g.appendChild(flow);
  const rollers: Array<{ s: number; el: SVGGElement; x: number; y: number; a: number; shown: boolean }> = [];
  for (const side of [-1, 1]) {
    for (let sp = 2; sp < L; sp += 6) {
      const c = pointAt(path, sp);
      const a = angleAt(path, sp, 1);
      const el = s('g');
      el.appendChild(s('circle', { r: 0.7, fill: P.steelLight }));
      el.appendChild(s('circle', { r: 0.3, fill: P.steel }));
      el.style.visibility = 'hidden';
      g.appendChild(el);
      rollers.push({ s: sp, el, x: c.x - Math.sin(a) * side * 5.6, y: c.y + Math.cos(a) * side * 5.6, a: deg(a), shown: false });
    }
  }
  rollers.sort((p, q) => p.s - q.s);
  return { reveal, rollers, flow };
}

class CandyReward implements RewardRun {
  private cv: Convoy;
  private portals: Portals;
  private sweets: Vehicle[];
  private finaleDone = false;

  constructor(private ctx: ThemeCtx) {
    this.sweets = [wrapped(P.pink), lollipop(P.teal), jellyBear(P.orange), wrapped(P.yellow), jellyBear(P.purple)];
    const strokeLen = ctx.strokes.reduce((a, p) => a + p.length, 0);
    this.cv = new Convoy(ctx, this.sweets, { vmax: Math.max(38, Math.min(54, strokeLen / 4)), turnSlow: 0.2, sway: 6, pause: 16 });
    this.cv.onPortal = (c, i, appearing) => {
      portalSparkle(ctx, c, i, appearing);
      if (appearing) sfx.ding(1 + i * 0.12);
    };
    this.portals = new Portals(ctx, this.cv);
    ctx.scope.later(0.35, () => {
      sfx.ding();
      this.cv.started = true;
    });
    ctx.scope.add((dt, t) => this.update(dt, t));
  }

  private update(dt: number, t: number) {
    const cv = this.cv;
    cv.update(dt, t);
    if (!this.finaleDone && cv.odo >= cv.lastStrokeEnd + 4) this.finale();
    cv.cars.forEach((c, i) => {
      if (c.scale > 0.6 && Math.random() < dt * 1.5) this.ctx.stage.particles.emit({ x: c.x + (Math.random() - 0.5) * 3, y: c.y + (Math.random() - 0.5) * 3, maxLife: 0.6, size: 0.8, sizeEnd: 0.1, color: P.white, shape: 'star', vrot: 4 });
      void i;
    });
    this.portals.update();
  }

  private finale() {
    this.finaleDone = true;
    this.cv.vmax *= 0.7;
    celebrate(this.ctx, { colors: CANDY });
  }

  tap(q: Pt): boolean {
    const i = this.cv.hit(q, 6);
    if (i < 0) return false;
    sfx.ding(1 + i * 0.1);
    this.sweets[i].body.animate([{ transform: 'rotate(0deg) scale(1)' }, { transform: 'rotate(360deg) scale(1.4)' }], { duration: 600, easing: 'ease-in-out' });
    this.cv.jump(i, 0.8);
    this.cv.started = true;
    const c = this.cv.cars[i];
    starBurst(this.ctx.stage.particles, c.x, c.y, CANDY, 10, 22);
    return true;
  }
}
