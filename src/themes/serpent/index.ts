/**
 * SERPENT theme (S) — the desert.
 *  transform : a smooth sandy groove is pressed along each stroke in tracing order, with wavy
 *              slither marks on its sides and puffs of sand at the front.
 *  reward    : a long, friendly snake (head + many body rings) slides exactly along the tracing —
 *              its whole body takes the shape of the letter — tongue flicking.
 *  taps      : the snake lifts its head and hisses; cacti bloom; tumbleweeds roll by.
 *  finale    : fireworks and confetti.
 */
import { P } from '../../theme';
import { s } from '../../fx/svg';
import { type Pt, type SampledPath, pointAt, offsetPolyline, polyToD } from '../../engine/geometry';
import { sfx } from '../../audio';
import { starBurst } from '../../fx/particles';
import type { ThemeCtx, ThemeModule, RewardRun } from '../types';
import { desertScenery } from '../scenery';
import { Convoy, type Vehicle } from '../common/convoy';
import { Portals, portalSparkle } from '../common/portals';
import { celebrate, prepReveal, sweepStrokes, fadeGhost, fadeInk } from '../common/celebrate';

const BODY = '#5cc46a';
const STRIPE = P.yellow;

function snakeHead(): Vehicle & { tongue: SVGElement } {
  const g = s('g');
  const body = s('g');
  const tongue = s('path', { d: 'M2.6 0 L4.4 0 M4.4 0 L5 -0.5 M4.4 0 L5 0.5', fill: 'none', stroke: P.red, 'stroke-width': 0.3, 'stroke-linecap': 'round', opacity: 0 });
  body.appendChild(tongue);
  body.appendChild(s('ellipse', { rx: 3, ry: 2.2, fill: BODY }));
  body.appendChild(s('ellipse', { cx: -0.4, rx: 1.8, ry: 1.1, fill: '#7fd68a' }));
  for (const y of [-1, 1]) {
    body.appendChild(s('circle', { cx: 1.2, cy: y * 1.2, r: 0.75, fill: P.white }));
    body.appendChild(s('circle', { cx: 1.45, cy: y * 1.2, r: 0.4, fill: P.ink }));
  }
  for (const y of [-0.4, 0.4]) body.appendChild(s('circle', { cx: 2.6, cy: y, r: 0.15, fill: '#3f9e52' }));
  g.appendChild(body);
  const shadow = s('g');
  shadow.appendChild(s('ellipse', { rx: 3, ry: 2.2, fill: P.shadow }));
  return { g, body, shadow, length: 5.6, bogie: 1, tongue };
}

function snakeRing(k: number, n: number): Vehicle {
  const r = 2 - (k / n) * 1.3; // tapering toward the tail
  const g = s('g');
  const body = s('g');
  body.appendChild(s('circle', { r, fill: BODY }));
  if (k % 2 === 0) body.appendChild(s('ellipse', { rx: r * 0.35, ry: r * 0.95, fill: STRIPE }));
  body.appendChild(s('circle', { cx: -r * 0.2, cy: -r * 0.35, r: r * 0.3, fill: '#8ee098', opacity: 0.7 }));
  g.appendChild(body);
  const shadow = s('g');
  shadow.appendChild(s('circle', { r, fill: P.shadow }));
  return { g, body, shadow, length: r * 1.6, bogie: 0.3, gapBefore: -r * 0.55 };
}

export const serpentTheme: ThemeModule = {
  id: 'serpent',
  ghost: { fill: 'rgba(255,255,255,0.65)', edge: 'rgba(180,130,60,0.45)' },
  ink: '#ffffff',

  decor(ctx) {
    desertScenery(ctx);
  },

  demoActor() {
    const h = snakeHead();
    const g = s('g');
    g.appendChild(h.g);
    return g;
  },

  async transform(ctx) {
    fadeGhost(ctx);
    const grooves = ctx.strokes.map((p) => buildGroove(ctx, p));
    let last = 0;
    await sweepStrokes(
      ctx,
      1.2,
      (i, front, k) => {
        grooves[i].forEach((f) => f(front));
        const p = pointAt(ctx.strokes[i], front);
        for (let n = 0; n < 2; n++) ctx.stage.particles.emit({ x: p.x, y: p.y, vx: (Math.random() - 0.5) * 14, vy: (Math.random() - 0.5) * 14, drag: 3, size: 0.9, sizeEnd: 2.6, maxLife: 0.6, color: '#f7e0aa', alpha: 0.8, shape: 'puff', front: false });
        if (performance.now() - last > 140) {
          last = performance.now();
          sfx.hiss();
        }
        fadeInk(ctx, i, k);
      },
      (i) => {
        const end = pointAt(ctx.strokes[i], ctx.strokes[i].length);
        starBurst(ctx.stage.particles, end.x, end.y, [P.yellow, P.orange, P.white], 8, 18);
      },
    );
  },

  reward(ctx) {
    return new SnakeReward(ctx);
  },
};

function buildGroove(ctx: ThemeCtx, path: SampledPath) {
  const g = s('g');
  ctx.stage.layers.track.appendChild(g);
  const L = path.length;
  const mk = (d: string, stroke: string, w: number, op = 1) => {
    const el = s('path', { d, fill: 'none', stroke, 'stroke-width': w, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', opacity: op });
    g.appendChild(el);
    return prepReveal(el, L);
  };
  const wavy = (side: number) => {
    const pts = offsetPolyline(path, side * 4.4).map((p, k, arr) => {
      if (k === 0 || k === arr.length - 1) return p;
      const q = arr[k + 1];
      const dx = q.x - p.x;
      const dy = q.y - p.y;
      const n = Math.hypot(dx, dy) || 1;
      const w = Math.sin(k * 0.9) * 0.7;
      return { x: p.x - (dy / n) * w, y: p.y + (dx / n) * w };
    });
    return polyToD(pts);
  };
  return [mk(path.d, '#dcb267', 12.4), mk(path.d, '#f7e0aa', 10.6), mk(path.d, '#fbe9c2', 5, 0.8), mk(wavy(-1), '#c99a52', 0.5, 0.7), mk(wavy(1), '#c99a52', 0.5, 0.7)];
}

class SnakeReward implements RewardRun {
  private cv: Convoy;
  private portals: Portals;
  private head: ReturnType<typeof snakeHead>;
  private finaleDone = false;
  private tongueT = 0.8;

  constructor(private ctx: ThemeCtx) {
    this.head = snakeHead();
    const n = 16;
    const rings = Array.from({ length: n }, (_, k) => snakeRing(k, n));
    const strokeLen = ctx.strokes.reduce((a, p) => a + p.length, 0);
    this.cv = new Convoy(ctx, [this.head, ...rings], { vmax: Math.max(36, Math.min(52, strokeLen / 4)), turnSlow: 0.2, sway: 0, pause: 14 });
    this.cv.onPortal = (c, i, appearing) => {
      if (i === 0) portalSparkle(ctx, c, i, appearing);
    };
    this.portals = new Portals(ctx, this.cv);
    ctx.scope.later(0.35, () => {
      sfx.hiss();
      this.cv.started = true;
    });
    ctx.scope.add((dt, t) => this.update(dt, t));
  }

  private update(dt: number, t: number) {
    const cv = this.cv;
    cv.update(dt, t);
    if (!this.finaleDone && cv.odo >= cv.lastStrokeEnd + 4) this.finale();
    // tongue flicks every now and then
    this.tongueT -= dt;
    if (this.tongueT <= 0) {
      this.tongueT = 0.8 + Math.random() * 1.2;
      const tg = this.head.tongue;
      tg.animate([{ opacity: 0 }, { opacity: 1 }, { opacity: 0 }, { opacity: 1 }, { opacity: 0 }], { duration: 400 });
    }
    void t;
    this.portals.update();
  }

  private finale() {
    this.finaleDone = true;
    this.cv.vmax *= 0.7;
    celebrate(this.ctx, { colors: [BODY, STRIPE, P.orange, P.pink, P.white] });
    this.ctx.scope.later(0.5, () => sfx.hiss());
  }

  tap(q: Pt): boolean {
    const i = this.cv.hit(q, 6);
    if (i < 0) return false;
    sfx.hiss();
    this.cv.jump(0, 1);
    this.head.tongue.animate([{ opacity: 0 }, { opacity: 1 }, { opacity: 1 }, { opacity: 0 }], { duration: 700 });
    this.cv.started = true;
    return true;
  }
}
